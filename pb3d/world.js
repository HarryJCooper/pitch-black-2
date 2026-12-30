/* The world as one acoustic space, on top of pb3d. WORLD.md says how to use it.
   PBSpace works out how sound gets from one point to another: straight there, round corners, through doorways, through walls, and as reverberation.
   It touches no audio, so the player's ears and every guard's ears use exactly the same answer.
   PBWorld plays sounds through that answer. Metres; x right, z towards you, north is -z; heading 0 faces north, positive turns right. */
'use strict';
const PBSpace=(()=>{
  const EPS=.02,EAR=1.6,hyp=Math.hypot,clamp=(v,a,b)=>{const t=v>b?b:v;return t<a?a:t},db=a=>Math.pow(10,-a/20);
  /* what a floor takes off a sound on its way to the room beneath, at 250 Hz, 1 kHz and 4 kHz: something said, then something that hits it. A bare timber floor stops speech by about 45 dB and a concrete one by 53 in a laboratory; these let more through, for the same reason as walls do, further down.
     A footstep on boards is as loud beneath as beside you in the bass and nearly gone at the top. On stone the knock itself comes through. Carpet leaves the thud */
  /* how much of what a corner takes is taken from the room's ring too */
  const round=l=>l<10?l:10+6*(1-Math.exp((10-l)/6));
  /* what a shut wooden door stops, as hung. Sound leaks in round its edges, and treble best of all, so a voice behind one is quiet but crisp, where behind a wall it is dull. Between two measured doors: one with a 6 mm gap under it, 19 18 21, and one with seals, 15 18 29 */
  const HUNG=[12,16,22];
  const FLOORS={wood:[[9,20,38],[-3,10,28]],stone:[[14,30,48],[5,11,18]],carpet:[[10,24,44],[2,24,50]]};
  /* What things are made of, at 250 Hz, 1 kHz and 4 kHz. soak: share of a sound lost each time it bounces. stop: decibels lost going through.
     rough: share of a 1 kHz sound scattered at a bounce instead of mirrored, half that at 250 Hz and twice at 4 kHz.
     Real stone stops nearly everything; these figures let a little through, because a game needs you to know someone is there. */
  const materials={
    stone:{rough:0.2,soak:[.045,.055,.09],stop:[12,25,44]},  brick:{rough:0.25,soak:[.05,.07,.1],stop:[12,25,42]},     concrete:{rough:0.1,soak:[.03,.04,.06],stop:[14,30,48]},
    tile:{rough:0.1,soak:[.02,.025,.04],stop:[12,25,42]},    metal:{rough:0.15,soak:[.05,.035,.04],stop:[8,20,34]},    glass:{rough:0.05,soak:[.12,.06,.04],stop:[6,14,25]},
    wood:{rough:0.2,soak:[.16,.12,.14],stop:[6,13,27]},      plaster:{rough:0.1,soak:[.12,.09,.1],stop:[20,34,45]},    earth:{rough:0.5,soak:[.25,.5,.65],stop:[15,34,54]},
    leaves:{rough:0.9,soak:[.1,.25,.45],stop:[1,3,9]}, grit:{rough:0.5,soak:[.2,.4,.55],stop:[14,30,48]},       cloth:{rough:0.5,soak:[.3,.65,.8],stop:[1.5,5,12]},      carpet:{rough:0.3,soak:[.15,.45,.7],stop:[3,8,16]},
    books:{rough:0.6,soak:[.3,.5,.6],stop:[9,20,34]},        water:{rough:0.05,soak:[.01,.015,.03],stop:[20,40,60]},   sky:{soak:[1,1,1],stop:[0,0,0]}};
  /* The late sound is worked out in nine octaves, 63 Hz to 16 kHz. Materials are given at three of them and spread over the rest the way measured walls behave: a little more lost in the deep bass, more and more towards the top.
     AIR9: decibels lost per metre by the air itself, 15 degrees and 60% damp (ISO 9613-1). It is why nothing above 8 kHz rings for much over a second in any real place, however hard the walls. */
  const OCT=[63,125,250,500,1000,2000,4000,8000,16000], AIR9=[.00012,.00042,.0012,.0023,.0041,.0095,.0306,.11,.367],
    spread=a=>a.length===9?a:[a[0]*1.15,a[0]*1.05,a[0],Math.sqrt(a[0]*a[1]),a[1],Math.sqrt(a[1]*a[2]),a[2],a[2]*1.4,a[2]*1.7].map(v=>Math.min(.98,v)),
    /* the longest each octave may last next to 1 kHz, whatever the walls are said to be. In measured rooms treble never outlasts the middle, and when it does it is heard as hiss, not as a room */
    MOST=[2.2,2.1,1.9,1.4,1,1,.9,.8,.7],
    /* and the least. Bass that dies first leaves a room sounding thin and bright, and no measured room of any size does it. The treble end is a little below the dullest real ones, so dark places stay dark */
    LEAST=[.6,.8,.85,.85,1,.7,.38,.17,.09],
    /* and how much of push's stretching each octave takes. Bigger than life is longer, not brighter */
    HOLD=[1,1,1,1,1,.8,.4,.2,.2],
    /* how long 2, 4, 8 and 16 kHz last in real rooms, from how long 1 kHz does: 1/T = a/T(1 kHz) + b, fitted to 55 measured places, 0.3 to 9 seconds long (scatter 9 to 25%). A stretched room is drawn two thirds of the way to it, so it is neither duller nor brighter than real ones, and materials still tell */
    REAL=[[.895,.079],[.827,.244],[.861,.666],[1.219,1.46]],
    /* a mouth sends its treble forwards, so less of it goes into the room than you hear from in front, and our sounds were all recorded close and from in front. Between six measured talkers (Leishman 2021) and a studio loudspeaker, decibels next to 1 kHz */
    OUT=[1.5,1,-1,-.5,0,-2.7,-4,-6,-8];
  const TOLD=new Map; /* how loud each traced room is, by name, in the measure of E */
  const mat=m=>typeof m==='object'&&m?m:materials[m]||materials.stone, AIR=[.0003,.0011,.006], F=[250,1000,4000], EDGE=[.79,1.26],HOW=F.map(f=>EDGE.map(e=>2*Math.sqrt(f*e/343)));
  /* Fresnel's integrals, C and minus S, to within .002 */
  let fC=0,fS=0,cutS=0,cutE=0,fLoX=0,fLoZ=0,fLoK=0,fLoF=0,fHiX=0,fHiZ=0,fHiK=0,fHiF=0;const PS=[],PE=[],PR=[],MIX_ALL=[],EMPTY=[];const fres=v=>{const x=v<0?-v:v,f=(1+.926*x)/(2+1.792*x+3.104*x*x),g=1/(2+4.142*x+3.492*x*x+6.67*x*x*x),t=Math.PI*x*x/2,c=Math.cos(t),s=Math.sin(t),C=.5+f*s-g*c,S=.5-f*c-g*s;if(v<0){fC=-C;fS=S}else{fC=C;fS=-S}},NONE=[0,0,0],CX=[0,0,0,0],CZ=[0,0,0,0],CU=[0,0,0,0],CK=[0,0,0,0],F99C=new Float64Array(6),F99S=new Float64Array(6);for(let i=0;i<3;i++)for(let n=0;n<2;n++){fres(HOW[i][n]*99);F99C[i*2+n]=fC;F99S[i*2+n]=fS}
  const G=[1,1,0,0,0,0],/* the same for the end of a thin board: one edge with a face either side of it, not two square corners. (x, z): the edge. (ix, iz): which way the board runs from there */
  rim=(ax,az,bx,bz,x,z,ix,iz)=>{const t=(X,Z)=>{const g=Math.atan2(ix*(Z-z)-iz*(X-x),ix*(X-x)+iz*(Z-z));return g<0?g+2*Math.PI:g},g=t(ax,az),k=t(bx,bz),w=g>k?g-k:k-g;if(w<=Math.PI+.02)return 1;const mc=-Math.cos((g+k)/2);return 1+((1+Math.sin((w-Math.PI)/2)/(mc>.02?mc:.02))**2-1)*clamp((w-Math.PI)/.3,0,1)},
  corners=(a,o,b,gain,dx,dz,d)=>{const ox0=o.x[0],ox1=o.x[1],oz0=o.z[0],oz1=o.z[1],ax=a.x,az=a.z,bx=b.x,bz=b.z,long=ox1-ox0>=oz1-oz0,mid=long?(oz0+oz1)/2:(ox0+ox1)/2,solid=clamp((long?oz1-oz0:ox1-ox0)/.6,0,1);if(d===undefined){dx=bx-ax;dz=bz-az;d=hyp(dx,dz)||1e-6}let m0=1,m1=1,t0=0,t1=0,s0=0,s1=0;/* the corners on each side, those furthest out counting most, and only what stands between the two */let p0=0,p1=0,q0=0,q1=0;for(let i=0;i<2;i++){const x=i?ox1:ox0,xax=x-ax,xbx=x-bx;for(let j=0;j<2;j++){const z=j?oz1:oz0,zaz=z-az,k=dx*zaz-dz*xax,U=(xax*dx+zaz*dz)/d,du=d-U,on=clamp((U<du?U:du)/.3,0,1);if(!on)continue;if(o.shut?.[i*2+j]){const ak=k<0?-k:k,g=12*on*clamp(ak/d/.2,0,1);if(k<0){if(g>s0)s0=g}else if(g>s1)s1=g;continue}const eArg=20*(hyp(xax,zaz)+hyp(xbx,z-bz)-d),w=on*(Math.exp(eArg<40?eArg:40)-.99),m=!gain?1:(solid>0?solid*(1+0.8*(slide(a,b,x,z,i?-1:1,j?-1:1,true)-1)):0)+(solid<1?(1-solid)*(long?rim(ax,az,bx,bz,x,mid,i?-1:1,0):rim(ax,az,bx,bz,mid,z,0,j?-1:1)):0)/* just past a doorway only a narrow beam comes, and little of it runs along the faces */;if(k<0){p0+=w*(1+on*(m-1));q0+=w}else{p1+=w*(1+on*(m-1));q1+=w}}}if(q0)m0=p0/q0;if(q1)m1=p1/q1;
        /* round something deep, sound has to turn twice, once at each corner, and the second turn costs again, the more so the higher and the deeper */
        const twice=(x,z,X,Z)=>{const k=dx*(z-az)-dz*(x-ax),K=dx*(Z-az)-dz*(X-ax);if(k*K<=0)return;const S=k>0?1:k<0?-1:0,e=hyp(X-x,Z-z);if((X-x)*dx+(Z-z)*dz<0){let t=x;x=X;X=t;t=z;z=Z;Z=t}const a1=S*Math.atan2((x-ax)*(Z-z)-(z-az)*(X-x),(x-ax)*(X-x)+(z-az)*(Z-z)),a2=S*Math.atan2((X-x)*(bz-Z)-(Z-z)*(bx-X),(X-x)*(bx-X)+(Z-z)*(bz-Z)),t=-(a1>a2?a1:a2);if(t<=0)return;const u1=((x-ax)*dx+(z-az)*dz)/d,u2=d-((X-ax)*dx+(Z-az)*dz)/d,v=e*t*t/Math.pow(t+.1,1.3)*clamp((u1<u2?u1:u2)/.3,0,1);if(k<0){if(v>t0)t0=v}else if(v>t1)t1=v};
        twice(ox0,oz0,ox1,oz0);twice(ox0,oz1,ox1,oz1);twice(ox0,oz0,ox0,oz1);twice(ox1,oz0,ox1,oz1);G[0]=m0;G[1]=m1;G[2]=t0;G[3]=t1;G[4]=s0;G[5]=s1};
  const SUM=new Float64Array(160),UP=new Float64Array(600);
  /* an opening shines straight ahead most of all, and little along its own wall. Standing in it, it is all round you */
  const shine=(w,v)=>{const d=w.d,k=(v[w.n]-d.at[w.n])*w.up,s=Math.abs(v[d.across]-d.at[d.across]);return clamp(Math.max(k/Math.max(.1,Math.hypot(k,s)),1.2-2*s/d.w),.1,1)};
  const EVEN=1;                                     /* pushed, rooms next door ring this much more than in life */
  const DEEP=[250,1000,4000].map(f=>1.3*Math.PI*f/343);
  /* The same where a wall ends, for each band, on both sides of the line of sight. A sound close along a wall comes with its own reflection, and past the corner both of them bend. Each fades as Fresnel's sum says,
     and the two together are what gets round (the uniform theory of Kouyoumjian and Pathak). So a voice against a wall is hardly quieter until you are well round the corner. Held against the exact answer in realism/corners.py */
  const LINE=[1,1,1],hug=(a,b,o)=>{const E=1.5*Math.PI,ix=o.wall.x,iz=o.wall.z,t=q=>{const g=Math.atan2(-iz*(q.z-o.z),-ix*(q.x-o.x))+Math.PI/2;return g<0?g+2*Math.PI:g},far=(q,c)=>q<=E?q:c>E/2?E:0,G=t(a),K=t(b),g=far(G,Math.min(K,E)),k=far(K,g),w=Math.abs(g-k),B=g+k,n=Math.min(B,2*E-B),A=Math.hypot(a.x-o.x,a.z-o.z),C=Math.hypot(b.x-o.x,b.z-o.z),
      way=q=>Math.sign(q-Math.PI)*Math.sqrt(Math.max(0,A+C-Math.sqrt(Math.max(0,A*A+C*C-2*A*C*Math.cos(q))))),W=q=>{const s=q-Math.PI;return s<1e-3?1:.5774/(-.5-Math.cos(q/1.5))*2*Math.sin(s/2)},c=W(w),d=W(n),v=way(w),u=way(n);
    for(let i=0;i<3;i++){const h=HOW[i][HOW[i].length>>1],D=v=>{fres(h*v);return Math.hypot(.5-fC,.5+fS)};LINE[i]=(c+d*D(u)/D(v))**2}return LINE};
  /* how much more a solid right-angled corner at x,z passes on from a to b than a thin edge would. ix and iz point into it */
  const slide=(a,b,x,z,ix,iz,soft)=>{const E=1.5*Math.PI;let G=Math.atan2(-iz*(a.z-z),-ix*(a.x-x))+Math.PI/2;if(G<0)G+=2*Math.PI;let K=Math.atan2(-iz*(b.z-z),-ix*(b.x-x))+Math.PI/2;if(K<0)K+=2*Math.PI;const ke=K<E?K:E,g=G<=E?G:soft&&ke>E/2?0:E,k=K<=E?K:soft&&g>E/2?0:E,w=g>k?g-k:k-g;if(w<=Math.PI+.02)return 1;const m=((.5774/(-.5-Math.cos(w/1.5))+.5774/(-.5-Math.cos((g+k)/1.5)))*2*Math.sin((w-Math.PI)/2))**2;return soft?1+(m-1)*clamp((w-Math.PI)/.3,0,1):m};

  /* Outdoors that is not empty: open:'courtyard', 'street' or 'wood'. First built and checked against measured places by Harry's Antigravity agents (realism/outdoors.json, yards.json).
     A courtyard is a room whose ceiling lets everything out. In a street sound also wanders off along it (Picaut, Simon and Hardy 1999). In a wood every trunk throws a little back, treble more than bass, and the rest leaves through the tops (Huisman and Attenborough 1991, Kaneko and Gamper 2021) */
  const trunk=k=>2/(1+(.727/k)**1.855)**1.681;     /* how much of the sound that meets a hard round trunk is thrown about, against its width. k: how many times round it a wavelength goes. Within .8 dB of the exact sum */
  /* how long a fade seems to last (-5 to -25 dB) when it also thins out by thin(t) */
  const fade=(T,thin)=>{const M=160,dt=Math.min(8,Math.max(.3,T*1.8))/M,e=[];let sum=0,a=-1,b=-1;for(let i=M-1;i>=0;i--){const t=(i+.5)*dt;e[i]=sum+=Math.exp(-13.8155*t/T)*thin(t)}
    const d=e.map(v=>10*Math.log10(v/e[0]+1e-30));a=d.findIndex(v=>v<-5);b=d.findIndex(v=>v<-25);if(a<0||b-a<2)return Math.max(.05,T);let x=0,y=0,xx=0,xy=0;for(let i=a;i<b;i++){x+=i*dt;y+=d[i];xx+=(i*dt)**2;xy+=i*dt*d[i]}const n=b-a,k=(n*xy-x*y)/(n*xx-x*x);return k<0?clamp(-60/k,.05,7):Math.max(.05,T)};
  function outdoors(r,p){const kind=r.open,X=r.x[1]-r.x[0],Z=r.z[1]-r.z[0],H=r.high,full=r.full??.03,real=1-Math.min(1,p),f=spread(mat(r.floor).soak),wm=mat(r.wall),w=spread(wm.soak),out=r.own_out??=r.out??OUT,air=i=>343*AIR9[i]/4.343;
    let raw,E,thin=()=>1,o={kind,soft:w[4],rough:wm.rough??.2};r.out=out;r.V=X*Z*H;
    /* Sound that flies low from wall to wall stays in a wide yard far longer than if it flew every way alike, which is only right for a deep one: so whichever is slower. The slow rule was fitted to made-up yards traced ray by ray (realism/courts.py). Windows, balconies and galleries scatter .25 more than the bare stuff; that one figure was set on two real yards and then held for a third, the bullring in Ronda (realism/check-ronda.py) */
    if(kind==='courtyard'){const walls=2*(X+Z)*H,fl=X*Z,S=walls+2*fl,a=OCT.map((_,i)=>Math.min(.95,(walls*w[i]+fl*f[i]+fl)/S+full)),even=a.map(a=>-S*Math.log(1-a)*343/(4*r.V)),low=OCT.map((_,i)=>343*(-.675*Math.log(1-Math.min(.95,w[i]+full))*(1/X+1/Z)+.793*Math.min(.9,o.rough+.25)**.893*(H/Math.sqrt(fl))**.565/H)),g=even.map((v,i)=>Math.min(v,low[i]));raw=g.map((v,i)=>13.8155/(v+air(i)));
      E=i=>walls/(walls+fl)*16*Math.PI/(S*a[i]/(1-a[i])+4*AIR9[i]/4.343*r.V);r.free=4*r.V/S;o.walls=['x','z']}
    /* how fast a street empties and how it fades along its length: fitted to 524 made-up streets traced ray by ray (realism/street.py), then held against rue Kervegan in Nantes. Sound that flies low and along the street stays far longer than if it flew every way alike */
    else if(kind==='street'){const W=Math.min(X,Z),L=Math.max(X,Z),D=2*W*H/(W+H)*343/3,t0=Math.max(.005,3*D/343/343),ln=q=>-Math.log(1-Math.min(.95,q+full));
      const g=OCT.map((_,i)=>343*(.898*ln(w[i])/W+.085*ln(f[i])/H+.285*o.rough**.367*(H/W)**.343/H+.639/L)+air(i));raw=g.map(v=>13.8155/v);thin=t=>1/Math.sqrt(1+t/t0);
      E=i=>1.23*2/Math.PI*Math.atan(2*H/W)*4*Math.PI*343*(1-Math.min(.95,w[i]+full))/(W*H)/(2*Math.sqrt(D*g[i]));o.reach=1.5*Math.sqrt(D/g[4]);r.free=3*D/343;o.t0=t0;o.walls=[X<=Z?'x':'z']}
    else{const N=r.trees??.18,D=r.trunk??.18,R=Math.sqrt(X*Z/Math.PI),near=1/Math.sqrt(Math.PI*N),t0=Math.max(.004,2*near/343),t1=Math.max(.01,(2-f[4])*H/686),bark=spread(mat(r.wall==='stone'?'wood':r.wall).soak),sig=OCT.map(q=>trunk(Math.PI*q*D/343)*D);
      /* .007 a metre at 4 kHz, four times that an octave up: twigs and needles. Set so that 4 kHz rings as it does in the Koli forest */
      raw=OCT.map((q,i)=>13.8155/(1/(R/(6.91*343)+R*R*N*sig[i]/(2.8915*343))+343*(N*sig[i]*bark[i]+.007*(q/4000)**2)+air(i)));thin=t=>1/((1+t/t0)*(1+t/t1));/* what the trunks round you both throw to you once, and once more off the ground, ten metres from the sound. Further and nearer, how much of it is already over does the rest. Nothing is fitted: at 500 Hz to 4 kHz it lands within 5 dB of Koli, where the guess before it was 5 to 10 too loud (realism/woods.py) */E=i=>Math.PI**2/8*(2-f[i])*N*sig[i]/10;r.out=out.map((v,i)=>v+Math.max(-24,10*Math.log10(sig[i]/sig[4])));r.free=2*near;Object.assign(o,{t0,t1,N,near})}
    const mid=fade(raw[4],thin),want=r.secs??mid,long=clamp(.7*Math.pow(want/.7,1+.42*p),.08,5.5),k=long/mid;r.tone=r.lasts?[...r.lasts]:raw.map((t,i)=>Math.max(.05,Math.min(t*Math.pow(k,k>1?HOLD[i]:1),.8*60/343/AIR9[i])));r.T=[2,4,6].map(i=>clamp(fade(r.tone[i],thin),.05,7));
    const live=Math.pow(.4,1-real)*clamp(Math.pow(r.T[1]/.7,.42*p),.35,2.2);r.E=[2,4,6].map(i=>Math.min(E(i),1.4+40*real)*live*(r.wet??1)**2);r.A=16*Math.PI/E(4);r.real=p<=0;r.outdoor=o;r.back=(m,k)=>Math.sqrt(1-Math.min(1,mat(m).soak[1]+full*.5))*k}

  class Space{
    constructor(world={},push=1){this.push=push;this.load(world)}
    load({rooms={},doors=[],props=[],patches=[],answers=[],stairs=[],curves=[],domes=[],dishes=[],rule=null,cover=null}={}){this.views=new WeakMap;this.shape=(this.shape||0)+1;
      this.cover=cover?.map(([a,b,c,d])=>({x:[Math.min(a,b),Math.max(a,b)],z:[Math.min(c,d),Math.max(c,d)]}))||null; /* for a map made of plain overlapping rectangles: where there is air at all. Rooms then say which part is which with test(x,z) */
      Object.assign(this,{stairs,curves,domes,dishes,rule,answers:answers.map((a,i)=>({id:'answer'+i,kind:'pipe',y:1,...a}))});
      this.rooms=Object.entries(rooms).map(([id,r])=>({id,high:r.open?20:4,wall:'stone',floor:'stone',...r,x:[Math.min(...r.x),Math.max(...r.x)],z:[Math.min(...r.z),Math.max(...r.z)]}));
      this.byId=Object.fromEntries(this.rooms.map(r=>[r.id,r]));
      this.doors=doors.map((d,i)=>this.#door({id:'door'+i,w:1.2,high:2.2,kind:'gap',...d,/* where one part of an open map meets the next there is no door frame. The walls' own corners are all that is in the way */bare:!!cover&&(d.kind??'gap')==='gap'&&d.high===undefined}));
      this.props=props.map(p=>{const box=Array.isArray(p.x),w=(p.w??.8)/2,e=(p.d??p.w??.8)/2;return{high:2.6,mat:'stone',...p,x:box?p.x:[p.x-w,p.x+w],z:box?p.z:[p.z-e,p.z+e]}});
      /* which corners of a thing stand against a wall: no way round it there */
      for(const p of this.props)for(let i=0;i<2;i++)for(let j=0;j<2;j++){const x=p.x[i]+(i?.1:-.1),z=p.z[j]+(j?.1:-.1),X=(p.x[0]+p.x[1])/2,Z=(p.z[0]+p.z[1])/2;if(!(this.cover||this.rooms).some(r=>this.in(r,x,z)&&(this.cover||this.in(r,X,Z)))&&!this.doors.some(d=>{const s=d.across==='x';return this.in({x:s?d.span:d.deep,z:s?d.deep:d.span},x,z)}))(p.shut||=[0,0,0,0])[i*2+j]=1}
      for(const d of this.doors)if(d.swing!=null&&d.kind==='door')this.props.push(this.#hang(d));
      this.patches=patches;this.rooms.forEach(r=>this.#sound(r));this.#nodes();this.version=(this.version||0)+1;return this}
    set(push){this.push=push;this.shape=(this.shape||0)+1;this.rooms.forEach(r=>this.#sound(r));this.#nodes();this.version++}
    /* Pushed further, doors and walls take more of the treble and a little less of the bass: a voice becomes an unmistakable murmur, not silence */
    /* a doorway is a short passage through the wall between two rooms */
    #door(d){const a=this.byId[d.a],b=this.byId[d.b];if(!a||!b)throw new Error(`Door ${d.id}: no room called ${a?d.b:d.a}`);
      if(d.across){d.mid=d.across==='x'?d.z:d.x;d.deep=[d.mid-.1,d.mid+.1];d.span=[d[d.across]-d.w/2,d[d.across]+d.w/2]}else{
      const gx=Math.max(a.x[0],b.x[0])-Math.min(a.x[1],b.x[1]),gz=Math.max(a.z[0],b.z[0])-Math.min(a.z[1],b.z[1]);
      d.across=gx>gz?'z':'x';                                  // the way the opening is wide
      const n=d.across==='x'?'z':'x',c=d[d.across],lo=a[n][1]<=b[n][0]+.5?a[n][1]:b[n][1],hi=a[n][1]<=b[n][0]+.5?b[n][0]:a[n][0];
      d.span=[c-d.w/2,c+d.w/2];d.deep=[Math.min(lo,hi)-.08,Math.max(lo,hi)+.08];d.mid=(d.deep[0]+d.deep[1])/2}
      d.box=d.across==='x'?{x:d.span,z:d.deep}:{x:d.deep,z:d.span};d.at={x:d.across==='x'?d.x:d.mid,z:d.across==='x'?d.mid:d.z};
      d.open=d.kind==='gap'?1:clamp(d.open??0,0,1);d.leaf=d.kind==='door'&&(d.mat??'wood')==='wood'?HUNG:mat(d.mat??(d.kind==='curtain'?'cloth':'wood')).stop;this.#leaf(d);return d}
    /* a door that swings into one of its rooms stands out from the wall when open, and is a thing in the way like any other. Bodies pass it: it is there to be heard, not bumped into */
    #hang(d){const r=this.byId[d.swing],n=d.across==='x'?'z':'x';if(!r||(d.swing!==d.a&&d.swing!==d.b))throw new Error(`Door ${d.id}: it can only swing into ${d.a} or ${d.b}`);
      const up=(r[n][0]+r[n][1])/2>d.mid,at=up?d.deep[1]-.06:d.deep[0]+.06,end=at+(up?1:-1)*d.w*.92,e=d.span[d.hinge?1:0]+(d.hinge?.025:-.025);
      return d.stand={leaf:d,high:d.high,mat:d.mat??'wood',[n]:[Math.min(at,end),Math.max(at,end)],[d.across]:[e-.02,e+.02],part:this.#stands(d)}}
    #stands(d){return clamp((d.open-.5)*2,0,1)}
    /* How much a door lets by: what goes through the leaf and what goes through the gap, added up. It is the width of the gap that counts, and a narrow one holds back the bass least, so the first crack makes the most difference. Pushed, the leaf stops more and the gap a little more, which keeps every step of easing a door open easy to hear.
       (Up to 2.26 the pushed gap was held back so far that a door did nothing below 4 kHz until it was more than a tenth open) */
    #leaf(d){const p=this.push,k=Math.min(1,p);d.loss=[0,1,2].map(i=>{const shut=db(d.leaf[i]*(1+.1*p)),gap=d.kind==='curtain'?d.open:Math.min(1,2*Math.sin(d.open*Math.PI/4)),by=Math.pow(Math.max(1e-6,gap),[.27,.45,.5][i]*(1+.3*k));return Math.max(0,-10*Math.log10(shut*shut*(1-gap)+by*by))})}
    door(id,open){const d=this.doors.find(d=>d.id===id);if(!d)throw new Error('No door called '+id);d.open=clamp(open,0,1);this.#leaf(d);if(d.stand){const was=d.stand.part;d.stand.part=this.#stands(d);if(was!==d.stand.part)this.shape++;if(was>0!==d.stand.part>0)this.#nodes()}this.version++;/* the ways a body can walk don't change with it */if(this.path?.of===this.version-1)this.path.of=this.version;return d}
    /* how a room answers: how long it rings, and how loud that is next to the sound itself at one metre. push drives each room away from an ordinary one */
    #sound(r){if(typeof r.open==='string')return outdoors(r,this.push);const p=this.push,X=r.x[1]-r.x[0],Z=r.z[1]-r.z[0],H=r.high,V=X*Z*H,walls=2*(X+Z)*H,fl=X*Z,S=walls+2*fl,w=mat(r.open?(r.wall_open??'sky'):r.wall).soak,f=mat(r.floor).soak,c=mat(r.open?'sky':r.roof??r.wall).soak,full=r.full??.03;
      const T=[],E=[];for(let i=0;i<3;i++){const A=walls*w[i]+fl*f[i]+fl*c[i]+S*full,a=Math.min(.95,A/S),t=.161*V/(-S*Math.log(1-a)+4*AIR[i]*V);T[i]=t;E[i]=16*Math.PI/(A/(1-a)+4*AIR[i]*V)}
      const mid=r.secs??T[1],long=clamp(.7*Math.pow(mid/.7,1+(mid>.7?.15:.2)*p),.12,5.5),real=1-Math.min(1,p),live=Math.pow(.19,1-real)*clamp(Math.pow(long/.7,(long>.7?.1:.42)*p),.12,2.6);   /* at push 1, kept under what a real empty room would do, so you can still tell where things are. At push 0, as loud as life. Never so far under the first echoes that a room answers at once and then hangs on, which no real one does (.13 up to 2.38), and hardly more for a big room, whose length already makes it louder: Harry found the big ones heavy */
      /* a traced room knows how loud it is as well: a soft one answers far more quietly than its length says, because what little comes back has mostly been counted among the first echoes, and a dome more loudly */const known=TOLD.get(r.echo),as=known?clamp(known/E[1],.03,4):1;r.tube=undefined;r.T=T.map(t=>clamp(t/T[1]*long,.08,7));r.E=E.map(e=>Math.min(e*as,1.4+40*real)*live*(r.wet??1)**2);if(r.open){r.T=[.5,.45,.3];r.E=[.004,.004,.002]}
      if(r.dead){r.T=[.06,.05,.05];r.E=[1e-7,1e-7,1e-7]}          /* no echo at all */
      if(r.tank){r.T=(Array.isArray(r.tank)?r.tank:[24,15,3.5]).map(t=>t*(.7+.3*p));r.E=[.8,.8,.8].map(e=>e*(r.wet??1)**2)}
      /* the same answer in nine octaves, for the ear. Walls are stretched with push; the air is not */
      const flat=(q,u,o)=>OCT.map((_,i)=>{const A=(walls*q[i]+fl*u[i]+fl*o[i])/S+full;return -.161*V/(S*Math.log(1-Math.min(.95,A)))}),raw=flat(spread(w),spread(f),spread(c)),k=long/raw[4];
      r.tone=r.open||r.dead||r.tank?OCT.map((_,i)=>i<4?r.T[0]:i<6?r.T[1]:r.T[2]*[1,.7,.5][i-6]):raw.map((t,i)=>{const m=long*(i<4?1+(MOST[i]-1)*(1-.75*clamp((long-.6)/.8,0,1)):MOST[i]),w=t*Math.pow(k,k>1?HOLD[i]:1),q=REAL[i-5],like=long>mid?mid*Math.pow(long/mid,HOLD[i]):long,near=v=>q?v*Math.pow(1/(q[0]/like+q[1])/v,.65*Math.min(1,p)):v; return near(Math.max(.05,Math.min(long*LEAST[i]*(i<5?1:clamp((long-.3)/.4,0,1)),.8*60/343/AIR9[i]),1/(1/Math.min(w,m)+343*AIR9[i]/60)))});
      /* or give the decay as measured in a real room: lasts, nine numbers in seconds */
      if(r.lasts){r.tone=[...r.lasts];if(!r.dead)r.E=[2,4,6].map(i=>Math.min(312*r.lasts[i]/V*(known?clamp(known/(312*r.lasts[4]/V),.03,4):1),1.4+40*real)*live*(r.wet??1)**2)} /* and how loud the room is follows from how long it lasts and how big it is */
      if(!r.open&&!r.dead&&!r.tank)r.T=[r.tone[2],r.tone[4],r.tone[6]];r.A=r.dead||r.open?1e5:r.tank?60:r.lasts?.161*V/r.lasts[4]:16*Math.PI/E[1];
      r.out??=OUT;r.real=p<=0;
      r.free=4*V/S;r.V=V;r.back=(m,k)=>Math.sqrt(1-Math.min(1,mat(m).soak[1]+full*.5))*k}
    /* Places where sound can turn a corner: both sides of every opening, the corners of things that block it, and where rooms run into each other */
    #nodes(){const N=[],add=(x,z,door,edge)=>N.push({x,z,door,edge:edge||door});this.edges=this.props.filter(p=>p.high>.3&&p.part!==0);
      for(const d of this.doors){if(d.bare)continue;const i=Math.min(.12,d.w*.2),deep=d.deep[1]-d.deep[0]>.5?[d.deep[0]+.08,d.deep[1]-.08]:[d.mid];for(const s of [d.span[0]+i,d.span[1]-i])for(const m of deep)d.across==='x'?add(s,m,d):add(m,s,d)}
      for(const p of this.props)if(p.high>1.4&&p.part!==0)for(const x of [p.x[0]-.15,p.x[1]+.15])for(const z of [p.z[0]-.15,p.z[1]+.15])if(this.clear(x,z,0))add(x,z,null,p);
      const air=this.cover||this.rooms,corner=(x,z,sx,sz)=>{if(this.edges.some(o=>o.wall&&o.x===x&&o.z===z&&o.wall.x===-sx&&o.wall.z===-sz))return;const o={x,z,wall:{x:-sx,z:-sz}};this.edges.push(o);add(x+sx*.12,z+sz*.12,null,o)};
      /* an open map: a corner is wherever three of the four quarters round a point are air and one is wall */
      if(this.cover){const X=[...new Set(air.flatMap(a=>a.x))],Z=[...new Set(air.flatMap(a=>a.z))],e=.01,open=(x,z)=>air.some(c=>x>=c.x[0]&&x<=c.x[1]&&z>=c.z[0]&&z<=c.z[1]);for(const x of X)for(const z of Z){const Q=[[1,1],[1,-1],[-1,1],[-1,-1]].filter(([i,j])=>!open(x+i*e,z+j*e));if(Q.length===1)corner(x,z,-Q[0][0],-Q[0][1])}}
      else air.forEach((a,i)=>air.forEach((b,j)=>{if(i===j)return;for(const x of a.x)for(const z of b.z)if(x>b.x[0]&&x<b.x[1]&&z>a.z[0]&&z<a.z[1]){const sx=x===a.x[0]?1:-1,sz=z===b.z[0]?1:-1;/* no corner where a third space fills it in */if(air.some(c=>x-sx*.05>c.x[0]&&x-sx*.05<c.x[1]&&z-sz*.05>c.z[0]&&z-sz*.05<c.z[1]))continue;corner(x,z,sx,sz)}}));
      /* which corners belong to one block: neighbours along a flat stretch of wall */
      const C=this.edges.filter(o=>o.wall),out=(x,z)=>air.some(c=>x>=c.x[0]&&x<=c.x[1]&&z>=c.z[0]&&z<=c.z[1]);this.hasWall=C.length>0;C.forEach((o,i)=>o.body=i);for(const o of C)for(const [n,m] of [['x','z'],['z','x']]){let k=null;for(const q of C)if(q!==o&&q[n]===o[n]&&q.wall[n]===o.wall[n]&&(q[m]-o[m])*o.wall[m]>0&&(!k||Math.abs(q[m]-o[m])<Math.abs(k[m]-o[m])))k=q;if(!k||k.wall[m]!==-o.wall[m]||k.body===o.body)continue;
        const L=Math.abs(k[m]-o[m]);let flat=true;for(let d=.05;d<L&&flat;d+=.2){const w=o[m]+o.wall[m]*d,at=e=>n==='x'?out(o.x+e,w):out(w,o.z+e);flat=!at(o.wall[n]*.05)&&at(-o.wall[n]*.05)}if(flat){const from=k.body;for(const q of C)if(q.body===from)q.body=o.body}}
      this.nodes=N;N.forEach((n,i)=>{n.i=i;n.to=[];n.link={o:n.edge,a:n.door?.at||n,b:n.door?.at||n,by:n}});
      const edge=(a,b,v)=>{const s=b.door&&!v.doors.includes(b.door)?{...v,doors:[...v.doors,b.door]}:v;return[b,s,this.#passed(a,s,a.door,b.door),s.doors.some(d=>!d.bare)]};
      for(let i=0;i<N.length;i++)for(let j=i+1;j<N.length;j++){const v=this.see(N[i],N[j])||this.#alongside(N[i],N[j]);if(v){N[i].to.push(edge(N[i],N[j],v));N[j].to.push(edge(N[j],N[i],v))}}}
    in(b,x,z,m=0){return x>=b.x[0]+m&&x<=b.x[1]-m&&z>=b.z[0]+m&&z<=b.z[1]-m}
    /* the room at a point; the nearest one if the point is in a wall */
    at(x,z){if(this.cover)return this.rooms.find(r=>r.test(x,z))||this.rooms.at(-1);let best=null,far=1e9;for(let i=0,R=this.rooms,n=R.length;i<n;i++){const r=R[i],rx=r.x,rz=r.z,dx=x<rx[0]?rx[0]-x:x>rx[1]?x-rx[1]:0,dz=z<rz[0]?rz[0]-z:z>rz[1]?z-rz[1]:0;if(!dx&&!dz){if(far>1e-6)return r;continue}const d=!dx?dz:!dz?dx:hyp(dx,dz);if(d<far-1e-6){far=d;best=r}}return best}
    ground(x,z){for(const p of this.patches){if(Array.isArray(p.x)?this.in(p,x,z):hyp(p.x-x,p.z-z)<=(p.r??.8))return p.floor}return this.at(x,z)?.floor}
    /* does a body fit here? Doors less than half open are in the way */
    clear(x,z,body=.25){if(this.props.some(p=>!p.leaf&&this.in(p,x,z,-body)))return false;if(this.rooms.some(r=>r.round?((x-(r.x[0]+r.x[1])/2)/((r.x[1]-r.x[0])/2-body))**2+((z-(r.z[0]+r.z[1])/2)/((r.z[1]-r.z[0])/2-body))**2<=1:this.in(r,x,z,body)))return true;return this.doors.some(d=>d.open>=.5&&this.in({x:d.across==='x'?d.span:[d.deep[0]-body,d.deep[1]+body],z:d.across==='x'?[d.deep[0]-body,d.deep[1]+body]:d.span},x,z,0)&&Math.abs((d.across==='x'?x:z)-d.at[d.across])<=Math.max(.1,d.w/2-body))}
    /* the part of a line, 0 to 1, that is inside a box */
    #cut(a,b,x,z,m){const ax=a.x,bx=b.x,lo=x[0]+m,hi=x[1]-m;if((ax<lo&&bx<lo)||(ax>hi&&bx>hi))return false;const az=a.z,bz=b.z,zlo=z[0]+m,zhi=z[1]-m;if((az<zlo&&bz<zlo)||(az>zhi&&bz>zhi))return false;let s=0,e=1,d=bx-ax;if(d>-1e-9&&d<1e-9){if(ax<lo||ax>hi)return false}else{const u=(lo-ax)/d,v=(hi-ax)/d,n=u<v?u:v,f=u<v?v:u;if(n>s)s=n;if(f<e)e=f;if(s>e)return false}
      d=bz-az;if(d>-1e-9&&d<1e-9){if(az<zlo||az>zhi)return false}else{const u=(zlo-az)/d,v=(zhi-az)/d,n=u<v?u:v,f=u<v?v:u;if(n>s)s=n;if(f<e)e=f;if(s>e)return false}cutS=s;cutE=e;return true}
    #blocks(p,a,b){if(p.part===0||!this.#cut(a,b,p.x,p.z,0))return false;const y=a.y??EAR,r=(b.y??EAR)-y,y0=y+r*cutS,y1=y+r*cutE;return(y0<y1?y0:y1)<p.high}
    /* a line that only clips the edge of an opening is not behind a wall yet. How much of one it meets, 0 to 1 */
    /* does a line go through the middle of an opening, well clear of both its sides? 0 to 1 */
    #clean(a,d,b){const x=d.across==='x',p=x?a.z:a.x,q=x?b.z:b.x;if((p-d.mid)*(q-d.mid)>=0)return 0;const u=(d.mid-p)/(q-p),c=x?a.x+(b.x-a.x)*u:a.z+(b.z-a.z)*u;return clamp(Math.min(c-d.span[0],d.span[1]-c)/.2,0,1)}
    #whole(x,z,deep){let near=3,by=null;for(const d of this.doors){if(d.bare||Math.abs((d.across==='x'?z:x)-d.mid)>deep/2+.4)continue;const k=hyp(Math.max(d.box.x[0]-x,0,x-d.box.x[1]),Math.max(d.box.z[0]-z,0,z-d.box.z[1]));if(k<near){near=k;by=d}}for(const o of this.edges)if(o.wall){const k=hyp(o.x-x,o.z-z);if(k<near){near=k;by=o}}return{w:Math.min(1,Math.max(deep/.6,near/.3)),by,more:15*Math.max(0,near-1)}}
    /* everything a straight line passes through: null if a wall or object is in the way, otherwise the doorways it uses. through: list the walls instead of giving up */
    see(a,b,through){const walls=through?[]:null;let len=0;
      for(let i=0,P=this.props,n=P.length;i<n;i++){const p=P[i];if(this.#blocks(p,a,b)){if(!through)return null;if(!len)len=hyp(a.x-b.x,a.z-b.z)||1e-6;walls.push({mat:p.mat,deep:.4,k:(p.occ??1)*(p.part??1),by:p,w:clamp((cutE-cutS)*len/Math.min(.4,p.x[1]-p.x[0],p.z[1]-p.z[0]),0,1)})}}
      let pn=0;const add=(s,e,r)=>{let j=pn++;while(j>0&&PS[j-1]>s){PS[j]=PS[j-1];PE[j]=PE[j-1];PR[j]=PR[j-1];j--}PS[j]=s;PE[j]=e;PR[j]=r};
      const R=this.cover||this.rooms,m=this.cover?0:EPS;for(let i=0,n=R.length;i<n;i++){const r=R[i];if(this.#cut(a,b,r.x,r.z,m))add(cutS,cutE,this.cover?null:r)}
      const doors=[];for(let i=0,D=this.doors,n=D.length;i<n;i++){const d=D[i];if(this.#cut(a,b,d.box.x,d.box.z,0)){/* a line on an open floor is no opening: there is air there or there isn't */if(!d.bare)add(cutS,cutE,null);if(cutE-cutS>1e-4)doors.push(d)}}
      if(!len)len=hyp(a.x-b.x,a.z-b.z)||1e-6;let at=0,last=null,end=0;/* cutting across the corner of a third room doesn't make a second wall all at once */const gap=(from,to,r)=>{const mid=(from+to)/2;let next=r;if(!next)for(let k=0;k<pn;k++)if(PR[k]&&PS[k]>=to-1e-9){next=PR[k];break}walls.push({mat:this.#heavier(last??next??(this.cover?this.at(a.x+(b.x-a.x)*mid,a.z+(b.z-a.z)*mid):null),next??last),deep:(to-from)*len,k:1,apart:end>0?clamp((from-end)*len/.6,0,1):1,...this.#whole(a.x+(b.x-a.x)*mid,a.z+(b.z-a.z)*mid,(to-from)*len)});end=to};
      const edge=.06/len;for(let k=0;k<pn;k++){const s=PS[k],e=PE[k],r=PR[k];if(s>at+1e-4+(at===0||s>=1?edge:0)){if(!through)return null;gap(at,s,r)}if(e>at){at=e;last=r??last}}
      if(at<1-edge-1e-4){if(!through)return null;gap(at,1,null)}
      return{doors,walls:walls||[],len}}
    /* a wall between two rooms is as solid as the more solid of its two faces, whichever side you are on: boards on stone are still stone */
    #heavier(a,b){const u=a?.wall??'stone',v=b?.wall??u;return mat(v).stop[1]>mat(u).stop[1]?v:u}
    /* What is left of a sound that has to squeeze through an opening or bend round something, from the wave sum for an edge (Fresnel's integrals), checked against realism/corners.py.
       The same sum counts just before you lose sight of a thing, so nothing jumps as you step round a corner. */
    /* Most of a map stands still, and so do the corners a way turns at. What bends round a thing between two of those is worked out once, and kept until something solid moves. With the ear or a sound at one end it is kept for as long as that stays where it is.
       Told apart by which point it is, not by where it is, so a point made up on the way is always worked out afresh */
    #memo(){let m=this.kept;if(m?.shape!==this.shape||m.nodes!==this.nodes){const id=new Map,all=o=>{if(o&&!id.has(o))id.set(o,id.size+3)};for(const n of this.nodes||[]){all(n);all(n.door?.at)}for(const e of this.edges)all(e);for(const d of this.doors){all(d);all(d.at)}m=this.kept={shape:this.shape,nodes:this.nodes,id,fixed:new Map,near:new Map,both:new Map,ends:null,ear:null,end:null}}return m}
    #keep(a,b){const m=this.kept,i=a===m.ear?1:a===m.end?2:m.id.get(a),j=b===m.ear?1:b===m.end?2:m.id.get(b);if(!i||!j)return null;m.i=i;m.j=j;const e=i===1||j===1,q=i===2||j===2;return e?q?m.both:m.near:q?m.ends:m.fixed}
    #canSee(a,b){const m=this.#memo(),k=this.#keep(a,b);if(!k)return!!this.see(a,b);const key=m.i*2048+m.j;let v=k.get(key);if(v===undefined)k.set(key,v=!!this.see(a,b));return v}
    #bend(a,o,b,on,only,way){if(way)return this.#bent(a,o,b,on,only,way);const m=this.#memo(),k=this.#keep(a,b),n=k&&m.id.get(o);if(!n)return this.#bent(a,o,b,on,only,way);const key=((m.i*2048+n)*2048+m.j)*16+(on?4:0)+(only==='side'?1:only==='top'?2:only==='beside'?3:0);let v=k.get(key);if(!v){if(k.size>5e4)k.clear();k.set(key,v=this.#bent(a,o,b,on,only,way))}return v}
    #rim(a,o,b,on,flag,mAx,val){const m=this.#memo(),k=this.#keep(a,b),n=k&&m.id.get(o);if(!n){const w=flag&1?{...b,[mAx]:val}:{...a,[mAx]:val};return flag&1?this.#bent(a,o,w,on):this.#bent(w,o,b,on)}const key=((m.i*2048+n)*2048+m.j)*16+flag;let v=k.get(key);if(!v){if(k.size>5e4)k.clear();const w=flag&1?{...b,[mAx]:val}:{...a,[mAx]:val};k.set(key,v=flag&1?this.#bent(a,o,w,on):this.#bent(w,o,b,on))}return v}
    #bent(a,o,b,on,only,way){const p=this.push,out=NONE,ax=a.x,az=a.z,bx=b.x,bz=b.z,dx=bx-ax,dz=bz-az,d=hyp(dx,dz)||1e-6;let ay=a.y??EAR,by=b.y??EAR,u=.5,door=o.span,x0,z0,x1,z1;
      if(door){if(o.bare)return out;const x=o.across==='x',m=o.mid,qa=x?az:ax,qb=x?bz:bx;if((qa-m)*(qb-m)>=0)return out;u=(m-qa)/(qb-qa);
        /* nobody goes through a low hatch standing up: whoever is in one has ducked under its top */
        const dc=o.at[o.across],dw=o.w/2,dh=o.high-.2,ca=x?ax:az,cb=x?bx:bz;
        const da1=qa-m,da2=ca-dc,da3=ay-dh;ay-=clamp(1-(da1<0?-da1:da1),0,1)*clamp(1-((da2<0?-da2:da2)-dw)/.5,0,1)*(da3>0?da3:0);
        const db1=qb-m,db2=cb-dc,db3=by-dh;by-=clamp(1-(db1<0?-db1:db1),0,1)*clamp(1-((db2<0?-db2:db2)-dw)/.5,0,1)*(db3>0?db3:0);
        x0=x?o.span[0]:m;z0=x?m:o.span[0];x1=x?o.span[1]:m;z1=x?m:o.span[1]}
      else if(o.wall){x0=o.x;z0=o.z;u=clamp(((o.x-ax)*dx+(o.z-az)*dz)/d/d,0,1)}
      else{if(!this.#between(a,o,b,dx,dz,d)||!this.#facing(a,o,b,true,dx,dz,d))return out;x0=fLoX;z0=fLoZ;x1=fHiX;z1=fHiZ;u=clamp((((o.x[0]+o.x[1])/2-ax)*dx+((o.z[0]+o.z[1])/2-az)*dz)/d/d,.02,.98)}
      /* how far round each edge is, in the measure the sum uses. Less than nothing on the other side of the straight line */
      /* exactly in line with a wall's edge, and past the end of it: the wall is not in the way */const lit=o.wall&&dx*o.wall.z-dz*o.wall.x<=0?-1:1;
      let v0,v1;
      if(!door&&!o.wall){const k0=dx*(z0-az)-dz*(x0-ax),k1=dx*(z1-az)-dz*(x1-ax);
        if(k0<=-1e-6||k0>=1e-6)v0=fLoF;else{const r0=hyp(x0-ax,z0-az)+hyp(x0-bx,z0-bz)-d;v0=lit*Math.sqrt(r0>0?r0:0)}
        if(k1<=-1e-6||k1>=1e-6)v1=fHiF;else{const r1=hyp(x1-ax,z1-az)+hyp(x1-bx,z1-bz)-d;v1=lit*Math.sqrt(r1>0?r1:0)}}
      else{let k0=dx*(z0-az)-dz*(x0-ax),r0=hyp(x0-ax,z0-az)+hyp(x0-bx,z0-bz)-d;v0=(k0>-1e-6&&k0<1e-6?lit:k0>0?1:k0<0?-1:0)*Math.sqrt(r0>0?r0:0);
        if(o.wall){v1=dx*o.wall.z-dz*o.wall.x>0?99:-99}else{let k1=dx*(z1-az)-dz*(x1-ax),r1=hyp(x1-ax,z1-az)+hyp(x1-bx,z1-bz)-d;v1=(k1>-1e-6&&k1<1e-6?lit:k1>0?1:k1<0?-1:0)*Math.sqrt(r1>0?r1:0)}}
      /* a door leaf hangs on the wall, so nothing gets round that end of it */if(o.leaf?.across){const lx=o.leaf.across==='x',lm=o.leaf.mid,e0=lx?z0-lm:x0-lm,e1=lx?z1-lm:x1-lm,i=(e0<0?-e0:e0)<(e1<0?-e1:e1)?0:1,t=i?v0:v1,w=i?v1:v0;if(w*t>0&&(w<0?-w:w)<(t<0?-t:t)&&!on)return out;if(i)v1=w<t?-99:99;else v0=w<t?-99:99}
      if(v0>v1){const t=v0;v0=v1;v1=t}if(only==='top'){v0=-99;v1=99}if(!door&&!o.wall&&(v0>1.5||v1<-1.5))return out;
      const top=o.high??99,A=u*d,B=d-A,up=top-(ay+(by-ay)*u);let h=99;if(!(top>50||only==='side'||only==='beside')){const rh=hyp(A,top-ay)+hyp(B,top-by)-hyp(d,ay-by);h=(up>0?1:up<0?-1:0)*Math.sqrt(rh>0?rh:0)}
      /* a solid right-angled corner passes on more than a thin edge would, because sound also slides along its two faces (the wedge term of Kouyoumjian and Pathak) */
      let more=null,m0=1,m1=1,t0=0,t1=0;if(o.wall)more=hug(a,b,o);else if(!door&&!o.leaf&&only!=='top'){corners(a,o,b,!only||only==='beside',dx,dz,d);m0=G[0];m1=G[1];t0=G[2];t1=G[3];v0-=G[4];v1+=G[5]}const both=m0!==1||m1!==1||t0>0||t1>0;
      /* and over the top of something deep, where sound slides along it too, and turns twice */
      let lid=1,flat=0;if(h<99&&!door&&!o.wall&&!o.leaf&&!only){let u0=0,u1=1;
        if(dx>-1e-9&&dx<1e-9){if(ax<o.x[0]||ax>o.x[1])u1=-1}else{const s=(o.x[0]-ax)/dx,t=(o.x[1]-ax)/dx,lo=s<t?s:t,hi=s<t?t:s;if(lo>u0)u0=lo;if(hi<u1)u1=hi}
        if(dz>-1e-9&&dz<1e-9){if(az<o.z[0]||az>o.z[1])u1=-1}else{const s=(o.z[0]-az)/dz,t=(o.z[1]-az)/dz,lo=s<t?s:t,hi=s<t?t:s;if(lo>u0)u0=lo;if(hi<u1)u1=hi}
        if(u1>u0){const U=u0*d,W=u1*d,deep=clamp((W-U)/.3,0,1),LA={x:0,z:ay},LB={x:d,z:by},hd=hyp(d,ay-by);let p0=0,q0=0;
          for(let s=0;s<2;s++){const c=s?W:U,dc=d-c,on=clamp((c<dc?c:dc)/.3,0,1);if(!on)continue;const eArg=20*(hyp(c,top-ay)+hyp(dc,top-by)-hd),w=on*(Math.exp(eArg<40?eArg:40)-.99);p0+=w*(1+on*(slide(LA,LB,c,top,s?-1:1,-1,true)-1));q0+=w}
          if(q0)lid=1+0.4*deep*(p0/q0-1);
          const a1=Math.atan2(top-ay,U>.01?U:.01),a2=Math.atan2(top-by,d-W>.01?d-W:.01),t=a1<a2?a1:a2;if(t>0){const dm=d-W;flat=(W-U)*t*t/Math.pow(t+.1,1.3)*clamp((U<dm?U:dm)/.3,0,1)}}}
      const res=[0,0,0],part=o.part??1;res.body=o.body;
      const v0s=v0*v0,v1s=v1*v1,dv2=v1s-v0s,vMin=v0<0&&v1>0?(v0s<v1s?v0s:v1s):0,h2=h>0?h*h:0;
      const ownS=way?way.len/(way.rest+Math.sqrt((d+vMin)*(d+vMin/2))):1,ownT=way?way.len/(way.rest+Math.sqrt((d+h2)*(d+h2/2))):1;
      const floorW=way?-20*Math.log10(way.len/(way.rest+d)):0,epsW=1e-4*(way?Math.min(1,((way.rest+d)/way.len)**2):1);
      for(let i=0;i<3;i++){let sum=0;for(let n=0;n<2;n++){const k=HOW[i][n],fi=i*2+n;let P0,P1,Q0,Q1;
          if(v0===-99){P0=-F99C[fi];P1=-F99S[fi]}else if(v0===99){P0=F99C[fi];P1=F99S[fi]}else{fres(k*v0);P0=fC;P1=fS}
          if(v1===99){Q0=F99C[fi];Q1=F99S[fi]}else if(v1===-99){Q0=-F99C[fi];Q1=-F99S[fi]}else{fres(k*v1);Q0=fC;Q1=fS}
          let x=Q0-P0,y=Q1-P1;if(door&&v0*v1>0){/* well to one side, the two edges beat against each other. Over a whole octave most of that evens out */const e=v0>0?.5:-.5,cross=(P0-e)*(Q0-e)+(P1+e)*(Q1+e),turn=Math.PI/2*k*k*dv2,xy=x*x+y*y,num=xy+2*cross*(1-1/(1+.12*turn*turn)),even=Math.sqrt((num>0?num:0)/(xy+1e-12));x*=even;y*=even}
          let ex=0,M=1;if(!door&&!o.wall){/* the same for what comes round the two sides of a thing: what no longer beats is left over, as so much more sound with no beat of its own */const a0=P0+.5,a1=P1-.5,b0=.5-Q0,b1=-.5-Q1,turn=Math.PI/2*k*k*dv2,t8=turn/8;ex=-(a0*b0+a1*b1)*(1-1/(1+Math.pow(t8,4)));if(both){const p=a0*a0+a1*a1,q=b0*b0+b1*b1;M=(p*m0/(1+DEEP[i]*t0)+q*m1/(1+DEEP[i]*t1))/(p+q+1e-12)}}{const t=(x-y)/2;y=(x+y)/2;x=t}
          if(door){if(h<99){fres(k*h);const s=fC+.5,t=fS-.5,c=(s-t)/2,g=(s+t)/2,X=x*c-y*g;y=x*g+y*c;x=X}sum+=x*x+y*y;continue}
          /* what comes round the sides, and what comes over the top, each as strong as its corners make it. Then the two beat against each other, which an octave evens out only once the ways are far apart */
          const X=1-x,Y=-y,m=(both?Math.sqrt(M):1)*ownS;let tx=0,ty=0,even=1;if(h<99){fres(k*h);const s=fC+.5,t=fS-.5,c=(s-t)/2,g=(s+t)/2,w=(lid!==1||flat?Math.sqrt(lid/(1+DEEP[i]*flat)):1)*ownT;tx=w*(x-x*c+y*g);ty=w*(y-x*g-y*c);const turn=Math.PI/2*k*k*(h2-vMin);even=1/(1+Math.pow(turn/8,4))}
          const term=m*m*(X*X+Y*Y+ex)+tx*tx+ty*ty+2*m*even*(X*tx+Y*ty);if(term>0)sum+=term}
        res[i]=clamp(-10*Math.log10((more?more[i]:1)*sum/EDGE.length+epsW),floorW,34)*(i===0?1:i===1?1+.05*p:1+.15*p)*part}return res}
    /* the two outermost points of a thing as seen along a line, one each side. Only the stretch beside the line counts: what reaches past either end of it is not in the way */
    #facing(a,o,b,far,dx,dz,d){const ax=a.x,az=a.z,bx=b.x,bz=b.z;if(d===undefined){dx=bx-ax;dz=bz-az;d=hyp(dx,dz)||1e-6}const ox0=o.x[0],ox1=o.x[1],oz0=o.z[0],oz1=o.z[1];
      CX[0]=ox0;CZ[0]=oz0;CX[1]=ox1;CZ[1]=oz0;CX[2]=ox1;CZ[2]=oz1;CX[3]=ox0;CZ[3]=oz1;
      for(let n=0;n<4;n++){const x=CX[n]-ax,z=CZ[n]-az;CU[n]=(x*dx+z*dz)/d;CK[n]=(dx*z-dz*x)/d}
      let has=false,loF=0,hiF=0,loX=0,loZ=0,loK=0,hiX=0,hiZ=0,hiK=0;
      /* far: outermost by how far sound has to go out of its way for it, so nothing jumps when one corner takes over from another */
      const take=(x,z,k)=>{let f=k;if(far){const r=hyp(x-ax,z-az)+hyp(x-bx,z-bz)-d;f=(k>0?1:k<0?-1:0)*Math.sqrt(r>0?r:0)}if(!has){has=true;loX=hiX=x;loZ=hiZ=z;loK=hiK=k;loF=hiF=f}else{if(f<loF){loX=x;loZ=z;loK=k;loF=f}if(f>hiF){hiX=x;hiZ=z;hiK=k;hiF=f}}};
      for(let i=0;i<4;i++){const j=(i+1)&3,u=CU[i],w=CU[j];if(u>=0&&u<=d)take(CX[i],CZ[i],CK[i]);if(u*w<0){const t=-u/(w-u);take(CX[i]+(CX[j]-CX[i])*t,CZ[i]+(CZ[j]-CZ[i])*t,CK[i]+(CK[j]-CK[i])*t)}if((u-d)*(w-d)<0){const t=(d-u)/(w-u);take(CX[i]+(CX[j]-CX[i])*t,CZ[i]+(CZ[j]-CZ[i])*t,CK[i]+(CK[j]-CK[i])*t)}}
      if(!has)return false;fLoX=loX;fLoZ=loZ;fLoK=loK;fLoF=loF;fHiX=hiX;fHiZ=hiZ;fHiK=hiK;fHiF=hiF;return true}
    /* does a thing stand between two points, rather than behind one of them? */
    #between(a,o,b,dx,dz,d){const ax=a.x,az=a.z;if(d===undefined){dx=b.x-ax;dz=b.z-az;d=hyp(dx,dz)||1e-6}const lo=((dx>=0?o.x[0]-ax:o.x[1]-ax)*dx+(dz>=0?o.z[0]-az:o.z[1]-az)*dz)/d,hi=((dx>=0?o.x[1]-ax:o.x[0]-ax)*dx+(dz>=0?o.z[1]-az:o.z[0]-az)*dz)/d;return hi>.02&&lo<d-.02}
    /* is this thing really in the way? If not, a path has no business going by its corner */
    #needs(a,o,b){const dx=b.x-a.x,dz=b.z-a.z,d=hyp(dx,dz)||1e-6;
      if(o.span){const x=o.across==='x',qa=x?a.z:a.x,qb=x?b.z:b.x;if((qa-o.mid)*(qb-o.mid)>1e-9)return false;const c=x?a.x+dx*(o.mid-qa)/(qb-qa):a.z+dz*(o.mid-qa)/(qb-qa);return c<o.span[0]+.3||c>o.span[1]-.3||qa===o.mid||qb===o.mid}
      if(o.wall)return(dx*(o.z-a.z)-dz*(o.x-a.x))/d*Math.sign(dx*o.wall.z-dz*o.wall.x)<.02;
      return this.#facing(a,o,b,false,dx,dz,d)&&fLoK<.02&&fHiK>-.02}
    /* a path by a corner that is not in the way of the straight line: only for when nothing better is open. Charged for how far out of its way it goes */
    #astray(a,n,b){const r=hyp(a.x-n.x,a.z-n.z)+hyp(b.x-n.x,b.z-n.z)-hyp(a.x-b.x,a.z-b.z),more=r>0?r:0;
      const v0=6+10*Math.log10(1+40*more*250/343),v1=6+10*Math.log10(1+40*more*1000/343),v2=6+10*Math.log10(1+40*more*4000/343);
      return[v0<34?v0:34,v1<34?v1:34,v2<34?v2:34]}
    /* The loss along a whole path: every opening it goes through and every thing it goes round, each worked out between the one before and the one after. A thing that turns out not to be in the way of its neighbours only counts for how closely it is missed.
       links: {o: the thing, a: where the path meets it, b: where it leaves it}. stays: leave it in, though the line may just clear it. odd: the path goes a silly way round, so use it only if there is no other */
    #veer(air,p,m,n,o,x){if(!m)return;const u=x?'x':'z',w=x?'z':'x',t=n[w]-p[w],c=(t>-1e-6&&t<1e-6)?p[u]:p[u]+(n[u]-p[u])*clamp((o.mid-p[w])/t,0,1),s=m[u]<(o.span[0]+o.span[1])/2?1:-1,on=clamp((s>0?o.span[1]-c:c-o.span[0])/.3,0,1);if((c-m[u])*s<=0||!on)return;const r=hyp(p.x-m.x,p.z-m.z)+hyp(n.x-m.x,n.z-m.z)-hyp(p.x-n.x,p.z-n.z),more=r>0?r:0;for(let i=0;i<3;i++){const v=air[i]+on*10*Math.log10(1+40*more*F[i]/343);air[i]=v<34?v:34}}
    #along(a,links,b,all){if(!links.length)return{loss:[0,0,0],odd:0,turns:[],far:null,near:[]};
      if(links.length>1)links=this.#faces(a,links,b);
      const L=[];for(let i=0,n=links.length;i<n;i++)if(!links[i].o.bare)L.push(links[i]);
      let only=null,rim=null,near=null,leaf0=0,leaf1=0,leaf2=0,odd=0,far=null;
      const air=[0,0,0];
      for(let i=0;i<L.length;i++){const li=L[i],o=li.o,p=i?L[i-1].b:a,n=i+1<L.length?L[i+1].a:b;/* out to an opening and back into the same room is no way at all */if(o.span){const x=o.across==='x';if(((x?p.z:p.x)-o.mid)*((x?n.z:n.x)-o.mid)<=1e-6){if(li.by)this.#veer(air,p,li.by,n,o,x);continue}
          /* unless one of the two is standing in it. Then it is the rim that is in the way, more of it the further in, up to what the whole opening takes at the middle */
          const q=p===a&&this.in(o.box,a.x,a.z)?a:n===b&&this.in(o.box,b.x,b.z)?b:null;if(q){const m=x?'z':'x',qm=q[m]-o.mid,s=qm>0?1:qm<0?-1:0,hb=(o.box[m][1]-o.box[m][0])/2,k=1-(qm<0?-qm:qm)/(hb>.01?hb:.01),r=q===a?this.#rim(a,o,n,true,8,m,o.mid-s*.004):this.#rim(p,o,b,true,9,m,o.mid-s*.004);(rim||=[]).push([k*r[0],k*r[1],k*r[2]]);if(o.loss){leaf0+=k*o.loss[0];leaf1+=k*o.loss[1];leaf2+=k*o.loss[2]}(near||=[]).push(o);if(li.by)this.#veer(air,p,li.by,n,o,x);L.splice(i,1);i=-1;continue}
          odd+=58;far=[p,li.a,n];L.splice(i,1);i=-1;continue}if(li.stays||this.#needs(p,o,n))continue;odd+=8;if(!this.#canSee(p,n)){odd+=50;far=[p,li.a,n]}(only||=[]).push(L.splice(i,1)[0]);i=-1}
      const loss=far?this.#astray(far[0],far[1],far[2]):air;if(leaf0||leaf1||leaf2){loss[0]+=leaf0;loss[1]+=leaf1;loss[2]+=leaf2}
      const turns=[];let upto=null,total=0;
      for(let i=0,ln=L.length;i<ln;i++){const l=L[i],p=i?L[i-1].b:a,n=i+1<ln?L[i+1].a:b,o=l.o;
        let tv;if(o.span||o.wall)tv=this.#bend(p,o,n,true);
        else if(!(i&&L[i-1].o.span)&&!(i+1<ln&&L[i+1].o.span)){
          if(!upto){upto=new Map;let c=a;for(let j=0,m=links.length;j<m;j++){const lk=links[j];total+=hyp(lk.a.x-c.x,lk.a.z-c.z);const s=total;total+=hyp(lk.b.x-lk.a.x,lk.b.z-lk.a.z);upto.set(lk,[s,total]);c=lk.b}total+=hyp(b.x-c.x,b.z-c.z)}
          const s=i?upto.get(L[i-1])?.[1]:0,e=i+1<ln?upto.get(L[i+1])?.[0]:total;
          tv=this.#bend(p,o,n,true,undefined,s===undefined||e===undefined||!(e>s)?null:{len:total,rest:total-(e-s)})}
        else{/* Something that stands past a doorway. Going round its side and going over it leave the doorway in different directions, and the way over has to turn further in the doorway than the way round, which is counted already */
          const edge=this.#bend(p,o,n,true,'side'),over=this.#bend(p,o,n,true,'top');let s0=edge[0],s1=edge[1],s2=edge[2],x0=0,x1=0,x2=0,once=0;
          const p0=s0,p1=s1,p2=s2;let met=false;
          for(let side=0;side<2;side++){const d=side?(i+1<ln?L[i+1]:null):(i?L[i-1]:null);if(!d?.o.span)continue;
            const q=side?(i+2<ln?L[i+2].a:b):(i>1?L[i-2].b:a),farP=side?p:n,l1=side?l.b:l.a,m=d.o.across==='x'?'z':'x';
            if((q[m]-d.o.mid)*(farP[m]-d.o.mid)>=0){x0+=34;x1+=34;x2+=34}else{const A=this.#bend(q,d.o,farP,true),B=this.#bend(q,d.o,l1,true);if(A[0]>B[0])x0+=A[0]-B[0];if(A[1]>B[1])x1+=A[1]-B[1];if(A[2]>B[2])x2+=A[2]-B[2]}
            if(!o.leaf&&!far&&d.o.w<=4&&!d.o.bare){const w=this.#beyond(q,d.o,o,farP),D=this.#bend(q,d.o,l1,true);if(w){
              /* standing in the doorway itself, there is only the thing */const qd=q[m]-d.o.mid,t=clamp(((qd<0?-qd:qd)-.05)/.15,0,1),alone=t<1?this.#bend(p,o,n,true,'beside'):null;if(t>once)once=t;/* between two doorways, whichever of them makes more of it */
              const a0=alone?alone[0]:s0,a1=alone?alone[1]:s1,a2=alone?alone[2]:s2;
              const u0=w[0]-D[0],u1=w[1]-D[1],u2=w[1]-D[1];
              const v0=(1-t)*a0+t*(u0>0?u0:0),v1=(1-t)*a1+t*(u1>0?u1:0),v2=(1-t)*a2+t*(p2>u2?p2:u2);
              if(met){if(v0>s0)s0=v0;if(v1>s1)s1=v1;if(v2>s2)s2=v2}else{s0=v0;s1=v1;s2=v2;met=true}}}}
          const v=[clamp(-10*Math.log10(10**(-s0/10)+(1-once)*10**(-(over[0]+x0)/10)+1e-9),0,s0),clamp(-10*Math.log10(10**(-s1/10)+(1-once)*10**(-(over[1]+x1)/10)+1e-9),0,s1),clamp(-10*Math.log10(10**(-s2/10)+10**(-(over[2]+x2)/10)+1e-9),0,s2)];v.body=edge.body;tv=v}
        turns.push(tv);if(o.loss){loss[0]+=o.loss[0];loss[1]+=o.loss[1];loss[2]+=o.loss[2]}}
      if(!far&&only){let hasDoor=false;if(all&&odd<9)for(let j=0,m=links.length;j<m;j++)if(links[j].o.span&&!links[j].o.bare){hasDoor=true;break}
        for(let j=0;j<only.length;j++){const l=only[j],dl=hyp(l.a.x-a.x,l.a.z-a.z);let i=0;while(i<L.length&&hyp(L[i].a.x-a.x,L[i].a.z-a.z)<dl)i++;const p=i?L[i-1].b:a,n=i<L.length?L[i].a:b;turns.push(this.#bend(p,l.o,n));if(hasDoor){const br=this.#brush(p,n,links);for(let k=0;k<br.length;k++)if(!br[k][0].wall)turns.push(br[k][1])}}}
      if(rim)for(let j=0;j<rim.length;j++)turns.push(rim[j]);return{loss,odd,turns,far,near:near||[]}}
    /* A thing standing just past a doorway: only a strip beside it can be seen through the opening, so the two together stop more than each by itself. One sum over the width of the opening, each part of it getting what passes the thing (Kirchhoff's sum, with Fresnel's inside it). Checked by realism/blocks.py */
    #beyond(q,d,o,n){const m=this.#memo(),k=this.#keep(q,n),i=k&&m.id.get(d),j=k&&m.id.get(o);if(!i||!j)return this.#past(q,d,o,n);const key=-(((m.i*2048+i)*2048+j)*2048+m.j);let v=k.get(key);if(v===undefined)k.set(key,v=this.#past(q,d,o,n));return v}
    #past(q,d,o,n){const x=d.across==='x',Q=x?q.x:q.z,qd=Math.max(.05,Math.abs((x?q.z:q.x)-d.mid)),N=x?n.x:n.z,nd=Math.abs((x?n.z:n.x)-d.mid);if(nd<.05)return null;const M=Math.max(8,Math.min(20,Math.ceil((d.span[1]-d.span[0])/.12))),W=(d.span[1]-d.span[0])/M,len=hyp(q.x-n.x,q.z-n.z),out=[0,0];
      const Y={x:0,z:0};for(let m=0;m<M;m++){const y=d.span[0]+(m+.5)*W;Y.x=x?y:d.mid;Y.z=x?d.mid:y;const dx=Y.x-n.x,dz=Y.z-n.z,l=hyp(dx,dz);const v=this.#facing(n,o,Y,true,dx,dz,l||1e-6);let lo=v?fLoF:0,hi=v?fHiF:0,sl=0,sh=0;if(v&&o.shut)for(let i=0;i<2;i++)for(let j=0;j<2;j++)if(o.shut[i*2+j]){const X=o.x[i],Z=o.z[j],k=(dx*(Z-n.z)-dz*(X-n.x))/l,U=((X-n.x)*dx+(Z-n.z)*dz)/l,ak=k<0?-k:k,du=l-U,g=12*clamp(ak/.2,0,1)*clamp((U<du?U:du)/.3,0,1);if(k<0){if(g>sl)sl=g}else if(g>sh)sh=g}
        SUM[m*5]=lo-sl;SUM[m*5+1]=hi+sh;/* never nothing: whoever stands in the opening may stand right on one of its parts */const nr=hyp(q.x-Y.x,q.z-Y.z),near=nr>.05?nr:.05;SUM[m*5+2]=l+near;SUM[m*5+3]=(qd/near+nd/l)/2/Math.sqrt(l*near)}
      corners(n,o,{x:x?clamp(Q,d.span[0],d.span[1]):d.mid,z:x?d.mid:clamp(Q,d.span[0],d.span[1])},true);
      /* and up its height, from under its top down to where nothing more is added: what reaches each part of it round the sides of the thing, and over the thing */
      const top=o.high??99,tall=top<50,c=clamp(Q+(N-Q)*qd/(qd+nd),d.span[0],d.span[1]),l1=hyp(c-Q,qd),l2=hyp(N-c,nd),ya=q.y??EAR,yb=n.y??EAR,um=clamp(((o.x[0]+o.x[1])/2-n.x)*((x?c:d.mid)-n.x)/l2/l2+((o.z[0]+o.z[1])/2-n.z)*((x?d.mid:c)-n.z)/l2/l2,.02,.98),lb=um*l2,la=l2-lb,door=Math.min(d.high??2.1,6),low=Math.min(ya,yb,door)-2.6,V=tall?2*Math.ceil((door-low)/.2):0;
      /* 3 numbers to each slice: how much of it counts, how much longer it is that way, how far past the top. Fine slices first, then ones twice as tall for the low band */
      for(let s=0,j=0;V&&s<2;s++)for(let v=0,n=V>>s,H=(door-low)/n;v<n;v++,j+=3){const y=low+(v+.5)*H,a=y+(yb-y)*la/l2;UP[j]=clamp((y-low)/1.2,0,1);UP[j+1]=hyp(l1,y-ya)-l1+hyp(l2,y-yb)-l2;UP[j+2]=Math.sign(top-a)*Math.sqrt(Math.max(0,hyp(la,top-y)+hyp(lb,top-yb)-hyp(l2,y-yb)))}
      /* how much longer the shortest way is round each side and over the top. What comes those three ways beats, and over a whole octave the beats even out, the more so the further apart the ways are */
      let eL=1e9,eR=1e9,eT=1e9;for(let m=0;m<M;m++){const c=m*5,p=SUM[c+2]-len,l=Math.min(0,SUM[c]),h=Math.max(0,SUM[c+1]);eL=Math.min(eL,p+l*l);eR=Math.min(eR,p+h*h);eT=Math.min(eT,p)}if(V){let t=1e9;for(let v=0,z=0;v<V;v++,z+=3){const e=Math.max(0,UP[z+2]);t=Math.min(t,UP[z+1]+e*e)}eT+=t}
      for(let i=0;i<2;i++){const g0=Math.sqrt(G[0]/(1+DEEP[i]*G[2])),g1=Math.sqrt(G[1]/(1+DEEP[i]*G[3]));let e=0;for(let h=0;h<2;h++){const k=HOW[i][h],K=k*k*Math.PI/2;let p0=1,r0=0,p1=0,r1=0;
          if(V){p0=0;const N=i?V:V>>1,H=(door-low)/N;for(let v=0,z=i?0:3*V;v<N;v++,z+=3){const t=-K*UP[z+1],on=UP[z],u=Math.cos(t)*on,w=Math.sin(t)*on,e=UP[z+2];p0+=u;r0+=w;fres(k*e);const s=fC+.5,j=fS-.5,X=1-(s-j)/2,Y=-(s+j)/2;p1+=X*u-Y*w;r1+=X*w+Y*u}const n=H*Math.sqrt(K/(2*Math.PI)*(l1+l2)/(l1*l2));p0*=n;r0*=n;p1*=n;r1*=n}
          let Lx=0,Ly=0,Rx=0,Ry=0,Tx=0,Ty=0;for(let m=0;m<M;m++){const c=m*5,t=-K*(SUM[c+2]-len),g=SUM[c+3],u=Math.cos(t)*g,w=Math.sin(t)*g;fres(k*SUM[c]);const c0=fC,s0=fS;fres(k*SUM[c+1]);
            const a=g0*(c0+.5),b=g0*(s0-.5),A=g1*(.5-fC),B=-g1*(.5+fS),x=(a-b)/2,y=(a+b)/2,X=(A-B)/2,Y=(A+B)/2;Lx+=x*u-y*w;Ly+=x*w+y*u;Rx+=X*u-Y*w;Ry+=X*w+Y*u;if(V){const P=(fC-fS-c0+s0)/2,Q=(fC+fS-c0-s0)/2;Tx+=P*u-Q*w;Ty+=P*w+Q*u}}
          /* the height is the same for both sides, and turns them alike */const tLR=K*(eL-eR),bLR=2/(1+.12*tLR*tLR),sx=Tx*p1-Ty*r1,sy=Tx*r1+Ty*p1,lx=Lx*p0-Ly*r0,ly=Lx*r0+Ly*p0,rx=Rx*p0-Ry*r0,ry=Rx*r0+Ry*p0;
          let sumE=lx*lx+ly*ly+rx*rx+ry*ry+sx*sx+sy*sy+bLR*(lx*rx+ly*ry);if(V){const tLT=K*(eL-eT),tRT=K*(eR-eT);sumE+=2/(1+.12*tLT*tLT)*(lx*sx+ly*sy)+2/(1+.12*tRT*tRT)*(rx*sx+ry*sy)}
          if(sumE>0)e+=sumE*W*W*K/(2*Math.PI)*len}out[i]=-10*Math.log10(e/2+1e-4)}return out}
    #passed(a,seen,skip,also){const D=seen.doors,n=D.length;if(!n)return EMPTY;let out=null;for(let i=0;i<n;i++){const d=D[i];if(d!==skip&&d!==also)(out||=[]).push(d)}if(!out)return EMPTY;if(out.length>1)out.sort((p,q)=>hyp(p.at.x-a.x,p.at.z-a.z)-hyp(q.at.x-a.x,q.at.z-a.z));for(let i=0;i<out.length;i++){const d=out[i];out[i]={o:d,a:d.at,b:d.at}}return out}
    /* For two points in plain sight. A corner of the walls that would cross the line between them if it ran on for ever can only do so past one end, or they would not be in sight. So it is not in the way at all */
    #aside(a,o,b){if(!o.wall)return false;const dx=b.x-a.x,dz=b.z-a.z,k=dx*(o.z-a.z)-dz*(o.x-a.x);if(k>0===dx*o.wall.z-dz*o.wall.x>0)return false;/* sight allows a few millimetres, so a line that only just cuts the corner still has it in the way */const l=dx*dx+dz*dz,u=dx*(o.x-a.x)+dz*(o.z-a.z);return!(u>0&&u<l&&k*k<1e-4*l)}
    /* the things one stretch of a way only just misses. They count too, or a way would come out of nowhere the moment its first corner came into view */
    #brush(a,b,links){const E=this.edges,en=E.length;if(!en)return EMPTY;const dx=b.x-a.x,dz=b.z-a.z,d=hyp(dx,dz)||1e-6,ln=links?links.length:0;let o=null;
      for(let i=0;i<en;i++){const e=E[i];if(ln){let has=false;for(let j=0;j<ln;j++)if(links[j].o===e){has=true;break}if(has)continue}
        if(e.wall){if(this.#aside(a,e,b))continue}else if(!this.#between(a,e,b,dx,dz,d))continue;
        const l=this.#bend(a,e,b);if(l[0]>.05||l[1]>.05||l[2]>.05)(o||=[]).push([e,l])}return o||EMPTY}
    /* A way whose first or last stretch only just clears something, and which can't be pulled straight without going through it. That thing belongs in the way (a pillar, a door leaf; corners of the walls come and go smoothly by themselves), or the way is lost on one side of a line and there on the other */
    #touched(a,e,q,links,far){let first=e;const bars=o=>!o.span&&!o.wall&&this.#needs(far[0],o,far[2]);while(first.prev)first=first.prev;const add=(p,n,list)=>(list||[]).filter(([o])=>bars(o)&&!links.some(l=>l.o===o)).map(([o])=>{let b=null,far=9e9;for(const c of this.nodes)if(c.edge===o){const d=hyp(c.x-p.x,c.z-p.z)+hyp(c.x-n.x,c.z-n.z);if(d<far){far=d;b=c}}return b&&{o,a:b,b,stays:true,d:hyp(b.x-p.x,b.z-p.z)}}).filter(Boolean).sort((x,y)=>x.d-y.d);
      const A=add(a,first.n,e.brush),Z=add(e.n,q,this.#brush(e.n,q,links)).filter(l=>!A.some(k=>k.o===l.o));const own=links.map(l=>bars(l.o)?{...l,stays:true}:l);return A.length+Z.length||own.some(l=>l.stays)?[...A,...own,...Z]:null}
    /* what one point can see and what it only just misses, kept until it moves or anything solid does. Apart for sounds on their way out of it and in to it */
    #near(p){let v=this.views.get(p);if(!v||v.x!==p.x||v.z!==p.z||v.y!==p.y||v.shape!==this.shape)this.views.set(p,v={x:p.x,z:p.z,y:p.y,shape:this.shape,seen:[],brush:[],into:[],skim:[],passed:[],lastD:[]});return v}
    #plus(loss,links,turns,g1,g2){let n=turns.length;for(let i=0;i<n;i++)MIX_ALL[i]=turns[i];const ln=links.length;
      if(g1&&g1.length)for(let i=0,m=g1.length;i<m;i++){const p=g1[i],e=p[0];let has=false;for(let j=0;j<ln;j++)if(links[j].o===e){has=true;break}if(!has)MIX_ALL[n++]=p[1]}
      if(g2&&g2.length)for(let i=0,m=g2.length;i<m;i++){const p=g2[i],e=p[0];let has=false;for(let j=0;j<ln;j++)if(links[j].o===e){has=true;break}if(!has)MIX_ALL[n++]=p[1]}
      return this.#mix(loss,MIX_ALL,n)}
    /* Several edges in a row. Going deep behind one and then another, each takes its full share. Only just clearing them they hardly add up: a sound that grazes n edges keeps 1/(n+1) of itself, not 1/2 of a half of a half (Lee 1978, IEEE Trans. Antennas Propag. 26, 852). Two corners of one block, with a flat wall between them, count once, because the wall between holds the sound up */
    #mix(loss,all,n=all.length){if(!n)return loss;for(let i=0;i<3;i++){let sum=0,prod=1,deep=0,most=null;for(let j=0;j<n;j++){const l=all[j],li=l[i];if(li<=0){loss[i]+=li;continue}let pa=l._a;if(!pa)l._a=pa=[l[0]>0?Math.pow(10,l[0]/20):0,l[1]>0?Math.pow(10,l[1]/20):0,l[2]>0?Math.pow(10,l[2]/20):0];const a=pa[i],u=a-1;if(l.body===undefined)sum+=u;else{const was=(most||=new Map).get(l.body)||0;if(u>was){sum+=u-was;most.set(l.body,u)}}prod*=a;const d=u<=1?0:u>=3?1:(u-1)/2;if(d>deep)deep=d}if(sum||prod!==1)loss[i]+=20*Math.log10(1+sum+deep*(prod-1-sum))}return loss}
    /* no sensible way goes through the same opening or round the same thing twice */
    #twice(links){for(let i=1;i<links.length;i++)for(let j=0;j<i;j++)if(links[i].o===links[j].o&&!links[i].o.bare)return true;return false}
    /* what a straight line loses to the doorways it goes through and the things it only just misses */
    #graze(a,b,s){let n=0;const add=o=>{if(this.#aside(a,o,b))return;/* somebody standing in an opening the line doesn't go through has its rim beside them: all of it on the middle line, as from the other side, down to nothing as they come out */
        if(o.span&&!o.bare){const m=o.across==='x'?'z':'x',p=a[m]-o.mid,q=b[m]-o.mid,e=p*q<0?null:this.in(o.box,a.x,a.z)?a:this.in(o.box,b.x,b.z)?b:null;if(e){const u=(e===a?p:q),k=1-Math.abs(u)/Math.max(.01,(o.box[m][1]-o.box[m][0])/2),far=e===a?q:p;if(k>0){const r=e===a?this.#rim(a,o,b,false,10,m,o.mid-(Math.sign(far)||1)*.004):this.#rim(a,o,b,false,11,m,o.mid-(Math.sign(far)||1)*.004);MIX_ALL[n++]=[k*r[0],k*r[1],k*r[2]]}return}}
        const v=this.#bend(a,o,b);if(v!==NONE)MIX_ALL[n++]=v};
      for(let i=0,D=s.doors;i<D.length;i++)add(D[i]);for(let i=0,E=this.edges;i<E.length;i++)add(E[i]);
      return this.#mix([0,0,0],MIX_ALL,n)}
    /* the room two openings in one wall share, and how far off its face to measure from. Between the same two rooms, it is the one the way so far has not come from */
    #shared(a,b,from){if(!a?.span||!b?.span||a===b||a.bare||b.bare||a.across!==b.across||Math.abs(a.mid-b.mid)>.3)return 0;const u=a.across==='x'?'z':'x';let s=0;for(const id of [a.a,a.b]){const r=this.byId[id];if(!r||id!==b.a&&id!==b.b)continue;const t=(r[u][0]+r[u][1])/2>a.mid?.35:-.35;if(!s||from&&(from[u]-a.mid)*t<0)s=t}return s}
    /* a way from one opening to another in the same wall turns out of the first, along the face, and in at the second. So those turns are measured from just off the wall and not from inside it */
    #faces(a,links,b){let L=links,first=0,last=links.length;for(let i=1;i<links.length;i++){const m=links[i-1].o,n=links[i].o,s=this.#shared(m,n,links[i-2]?.b||a);if(!s)continue;const u=m.across==='x'?'z':'x';/* whoever is already out of the first opening, on the side of the room they share, doesn't go through it. The same at the far end */if(i===1&&(a[u]-m.mid)*s>=0){first=1;continue}if(i===links.length-1&&(b[u]-n.mid)*s>=0){last=i;continue}if(L===links)L=[...links];L[i-1]={...L[i-1],b:{...L[i-1].b,[u]:m.mid+s}};L[i]={...L[i],a:{...L[i].a,[u]:n.mid+s}}}return first||last<links.length?L.slice(first,last):L}
    /* Two openings in one wall. A line from one to the other runs inside the wall, but sound comes out of the one, along the face of the wall and in at the other, through a room they share */
    #alongside(m,n){const a=m.door,b=n.door;if(!a||!b||a===b||a.across!==b.across||Math.abs(a.mid-b.mid)>.3)return null;const u=a.across==='x'?'z':'x';for(const id of [a.a,a.b]){const r=this.byId[id];if(!r||id!==b.a&&id!==b.b)continue;const s=(r[u][0]+r[u][1])/2>a.mid?.35:-.35,v=this.see({...m,[u]:a.mid+s},{...n,[u]:b.mid+s});if(v&&!v.doors.some(d=>!d.bare))return v}return null}
    /* how much of a door or curtain is between two points: all of it, or less for somebody standing in it, down to nothing as they come out on the other's side */
    #through(d,a,b){const m=d.across==='x'?'z':'x',p=a[m]-d.mid,q=b[m]-d.mid;if(p*q<0)return 1;const half=Math.max(.01,(d.box[m][1]-d.box[m][0])/2);let k=0;for(const [e,v] of [[a,p],[b,q]])if(this.in(d.box,e.x,e.z))k=Math.max(k,1-Math.abs(v)/half);return k}
    /* how far it still is from the last opening on the way to its end, or the whole way if there is none */
    #after(links,near,a,b){let c=b,d=0;for(let i=links.length-1;i>=0;i--){const l=links[i];d+=hyp(l.b.x-c.x,l.b.z-c.z);if(l.o.span&&!l.o.bare&&!near.includes(l.o))return Math.max(.5,d);d+=hyp(l.a.x-l.b.x,l.a.z-l.b.z);c=l.a}return d+hyp(a.x-c.x,a.z-c.z)}
    #turn(a,n,b){let t=Math.atan2(b.x-n.x,b.z-n.z)-Math.atan2(n.x-a.x,n.z-a.z);t=Math.abs(t)%(2*Math.PI);return t>Math.PI?2*Math.PI-t:t}
    /* which way is best: short, and not losing much at 1 kHz: a metre more is worth 2 decibels. A silly way round only counts when there is no other */
    #dear(len,loss,odd=0){return 2.2*len+loss+odd*4}
    /* every way out from one pair of ears, worked out once and used for all sounds */
    from(p){const key=[p.x,p.z,this.version].join();if(p.tree?.key===key)return p.tree;const N=this.nodes,nLen=N.length,view=this.#near(p),best=new Array(nLen*2).fill(null),open=[],start={x:p.x,z:p.z,y:p.y,under:p.under||0},loud=new Array(nLen).fill(null);const kept=this.#memo();kept.ear=start;kept.near=new Map;kept.both=new Map;
      const reach=(n,prev,seen,passed,hasDoor)=>{let links,loss,odd;const brush=prev?prev.brush:view.brush[n.i]||=this.#brush(start,n);
        if(prev&&prev.n.edge===n.edge){/* along a door leaf from one side of its doorway to the other: that is a way through the doorway, and has to be found as one */if(!n.door&&hasDoor)return;const pl=prev.links,pn=pl.length,l=pl[pn-1];links=pl.slice(0,pn-1);links.push(n.door?l:{o:l.o,a:l.a,b:n,by:l.by});loss=prev.loss;odd=prev.odd}
        else{const pl=prev?prev.links:EMPTY,pn=pl.length,an=passed.length;let via;
          if(!an){if(!n.edge.bare)for(let i=0;i<pn;i++)if(pl[i].o===n.edge)return;via=pl;links=pn?[...pl,n.link]:[n.link]}
          else{via=pn?[...pl,...passed]:passed;links=[...via,n.link];if(this.#twice(links))return}
          if(!via.length){odd=0;loss=this.#plus([0,0,0],links,EMPTY,brush)}else{const w=this.#along(start,via,n.door?.at||n);odd=w.odd;loss=this.#plus(w.loss,links,w.turns,brush)}}
        const len=(prev?prev.len:0)+seen.len,dl=n.door?n.door.loss[1]:0,cost=2.2*len+(loss[1]+dl)+odd*4,noise=8.686*Math.log(len>1?len:1)+loss[1]+dl+odd*4+(prev&&n.door&&prev.n.door===n.door?/* across from the other side of the same opening: only if nothing else gets here */12:0),at=prev&&!n.door&&prev.n.edge===n.edge?n.i+nLen:n.i,o=best[at],q=loud[n.i],rival=best[at<nLen?at+nLen:n.i],near=(!o||cost<o.cost)&&!(rival&&cost>rival.cost+6),most=!q||noise<q.noise-.01;if(!near&&!most)return;
        /* up to three are kept for each corner: the loudest, the handiest, and the handiest that came along the thing itself, which may not lead on the way the other does */const e={n,at,prev,len,loss,links,odd,cost,noise,brush,first:prev?prev.first:n};if(near)best[at]=e;if(most)loud[n.i]=e;open.push(e)};
      for(let i=0;i<nLen;i++){const n=N[i],s=view.seen[i]??=this.see(start,n)||0;if(s){const own=n.door&&!s.doors.includes(n.door)?{...s,doors:[...s.doors,n.door]}:s;reach(n,null,own,this.#passed(start,own,null,n.door),false)}}
      while(open.length){let k=0;for(let i=1;i<open.length;i++)if(open[i].cost<open[k].cost)k=i;const e=open.splice(k,1)[0];const r=best[e.at<nLen?e.at+nLen:e.n.i];if((best[e.at]!==e||r&&e.cost>r.cost+6)&&loud[e.n.i]!==e)continue;const to=e.n.to,pn=e.prev?.n;for(let i=0,m=to.length;i<m;i++){const ed=to[i],n=ed[0];if(n===pn)continue;reach(n,e,ed[1],ed[2],ed[3])}}
      const t={key,start,best:[...new Set([...best,...loud])].filter(Boolean),room:this.at(p.x,p.z)};try{p.tree=t}catch(e){}return t}
    #air(len){const k=.6+.7*this.push;return[0,.02*k*len,.13*k*len]}
    /* the best way round between a pair of ears and a point: how long, what it lost, and where it seems to come from */
    route(t,q){const view=this.#near(q),kept=this.#memo();if(kept.ear!==t.start){kept.ear=t.start;kept.near=new Map}kept.end=q;kept.ends=view.bends||=new Map;kept.both=new Map;let win=null;const ways=[],N=this.nodes;const s=this.see(t.start,q);if(s){const loss=this.#graze(t.start,q,s);for(const d of s.doors){const k=this.#through(d,t.start,q);for(let i=0;i<3;i++)loss[i]+=k*d.loss[i]}win={len:s.len,loss,cost:this.#dear(s.len,loss[1]),x:q.x,z:q.z,last:s.doors.at(-1)||null,doors:s.doors.filter(d=>{const m=d.across==='x'?'z':'x';return(t.start[m]-d.mid)*(q[m]-d.mid)<0}).sort((p,o)=>hyp(o.at.x-q.x,o.at.z-q.z)-hyp(p.at.x-q.x,p.at.z-q.z)),rest:s.len,seen:true}}
      for(let bi=0,B=t.best,bn=B.length;bi<bn;bi++){const e=B[bi];if(win&&e.cost>=win.cost+40)continue;const ni=e.n.i,v=view.into[ni]??=this.see(e.n,q)||0;if(!v)continue;
        let ps=view.passed[ni];if(ps===undefined){ps=view.passed[ni]=this.#passed(e.n,v,e.n.door);let ld=null;for(let j=v.doors.length-1;j>=0;j--)if(v.doors[j]!==e.n.door){ld=v.doors[j];break}view.lastD[ni]=ld||e.n.door||null}
        let links;if(!ps.length)links=e.links;else{links=[...e.links,...ps];if(this.#twice(links))continue}
        let {loss,odd,turns,far,near}=this.#along(t.start,links,q,true);if(odd>=50){const m=this.#touched(t.start,e,q,links,far);if(m){const w=this.#along(t.start,m,q);if(w.odd<odd){links=m;({loss,odd,turns,near}=w)}}}
        const skim=view.skim[ni]||=this.#brush(e.n,q);this.#plus(loss,links,turns,e.brush,skim);let last=view.lastD[ni];
        const len=e.len+v.len+(t.moved?hyp(e.first.x-t.start.x,e.first.z-t.start.z)-hyp(e.first.x-t.moved.x,e.first.z-t.moved.z):0),cost=2.2*len+loss[1]+odd*4;
        if(!odd){ways.push([len,loss])}else if(odd<9){for(let j=0;j<links.length;j++)if(links[j].o.span&&!links[j].o.bare){ways.push([len,loss]);break}}
        /* a corner close beside either end of the way is as good as gone round. The search keeps only one of two ways that cost alike, and which one depends on the end it starts from, so the way round that corner too is worked out here. Then a sound loses the same there and back */
        if(!odd&&this.hasWall)for(let side=0;side<2;side++){const list=side?skim:e.brush;if(!list||!list.length)continue;const first=!side;for(let li=0;li<list.length;li++){const o=list[li][0],l=list[li][1];if(!o.wall||l[1]<=3)continue;let has=false;for(let j=0;j<links.length;j++)if(links[j].o===o){has=true;break}if(has)continue;const n=N.find(n=>n.edge===o);if(!n)continue;const k=n.link,m=first?[k,...links]:[...links,k],w=this.#along(t.start,m,q,true);if(w.odd)continue;this.#plus(w.loss,m,w.turns,e.brush,skim);const more=first?hyp(n.x-t.start.x,n.z-t.start.z)+hyp(n.x-e.first.x,n.z-e.first.z)-hyp(e.first.x-t.start.x,e.first.z-t.start.z):hyp(n.x-e.n.x,n.z-e.n.z)+hyp(n.x-q.x,n.z-q.z)-v.len;ways.push([len+(more>0?more:0),w.loss])}}
        if(win&&win.cost<=cost)continue;let c=e;while(!last&&c){last=c.n.door||null;c=c.prev}
        /* it seems to be at the corner it came round, sliding back to the real place as the turn straightens out */
        const f=e.first,df=hyp(f.x-t.start.x,f.z-t.start.z)||1e-6,turn=e.prev?1:clamp(this.#turn(t.start,f,q)/.6,0,1),d=Math.max(.6,len*(1-turn)+Math.max(df,.6)*turn);
        win={len,loss,cost,x:t.start.x+(f.x-t.start.x)/df*d,z:t.start.z+(f.z-t.start.z)/df*d,corner:{x:f.x,z:f.z},last,doors:(links=this.#faces(t.start,links,q)).filter(l=>l.o.span&&!near.includes(l.o)).map(l=>l.o),rest:this.#after(links,near,t.start,q),seen:false,turn:e.n}}
      if(win){/* each pitch takes the way that suits it best, so nothing jumps when one way takes over from another */for(let wi=0;wi<ways.length;wi++){const len=ways[wi][0],loss=ways[wi][1],far=20*Math.log10(len/win.len);for(let i=0;i<3;i++)if(loss[i]+far<win.loss[i])win.loss[i]=loss[i]+far}
        /* louder than its length allows, because it came over something the way goes round: then it counts as nearer */const m=Math.min(0,win.loss[0],win.loss[1],win.loss[2]);if(m<0){win.gain=win.len*db(-m);win.loss[0]-=m;win.loss[1]-=m;win.loss[2]-=m}const a=this.#air(win.len);win.loss[0]+=a[0];win.loss[1]+=a[1];win.loss[2]+=a[2]}return win}
    /* straight through whatever is in the way */
    wall(t,q,air){const a=t.start,s=this.see(a,q,true),p=this.push,loss=this.#air(s.len);if(!s.walls.length)return null;/* the same, for what only bends round the things barely in the way */const by=[...loss];let whole=0,thick=0;const met=new Set,was=[0,0,0],hold=(stop,k,i)=>stop[i]*k*[1-.12*p,1+.1*p,1+.4*p][i],/* what is let through takes the place of what is shut out, so nothing changes as the line slips off the edge of a thing */veil=(l,v)=>-10*Math.log10(1-(1-10**(-Math.max(0,l)/10))*(1-10**(-v/10)));
      /* each thing in the way lets some through and some round its edge, whichever is more. So a wall comes in gradually as you step behind it */
      for(const w of s.walls){whole=Math.max(whole,w.w);if(!w.by||w.by.span||w.by.wall)thick=Math.max(thick,w.w*clamp((w.deep-.4)/.6,0,1));const m=mat(w.mat).stop,k=w.k*(1+Math.min(1.5,Math.max(0,w.deep-.5)*.25)),o=w.by&&!met.has(w.by)?w.by:null,clean=o?.span&&w.deep?this.#clean(a,o,q)*clamp((w.deep-(o.box?Math.min(o.box.x[1]-o.box.x[0],o.box.z[1]-o.box.z[0]):.4))/.5,0,1):0,round=o?this.#bend(a,o,q).map(l=>l+99*clean):null,again=w.by&&!o;if(o&&clean<1)met.add(o);
        for(let i=0;i<3;i++){const only=round?round[i]+(o.loss?.[i]||0)+(w.more||0):again?0:99,v=hold(m,k,i),l=round?veil(round[i]+(o.loss?.[i]||0)+(w.more||0),v):v;const more=l-(1-(w.apart??1))*(again?l:Math.min(l,was[i]));loss[i]+=more;by[i]+=only??more;was[i]=l}}
      for(const d of s.doors)if(!met.has(d)){const l=this.#bend(a,d,q),m=mat(this.#heavier(this.byId[d.a],this.byId[d.b])).stop;/* the wall round a doorway lets some through as well, just as it does beside the frame */for(let i=0;i<3;i++){loss[i]+=veil(d.loss[i]+l[i],hold(m,1,i));by[i]+=d.loss[i]+l[i]}}
      for(const [e,l] of this.#brush(a,q))if(!met.has(e))for(let i=0;i<3;i++){loss[i]+=e.mat&&!e.span&&!e.wall?veil(l[i],hold(mat(e.mat).stop,(e.occ??1)*(e.part??1),i)):l[i];by[i]+=l[i]}
      /* and what a thing barely in the way lets by may have been counted already, as sound bending round it. Only what the way round falls short of is added */
      const w2=whole*whole,far=air?20*Math.log10(Math.max(.5,air.len)/Math.max(.5,s.len)):0;return{len:s.len,loss:loss.map((l,i)=>{const g=10**(-l/10),e=air?10**(-(air.loss[i]+far)/10):0,b=10**(-by[i]/10);return Math.max(0,-10*Math.log10(w2*Math.max(0,g-(air?Math.min(b,e)+thick*Math.max(0,b-e)/* past a thick wall, what the search found is all that gets round */:0))+(1-w2)*Math.max(0,b-e)+1e-14))}),x:q.x,z:q.z}}
    /* the sound of a whole room heard from outside it, coming out of its nearest opening */
    /* the way to a doorway, worked out once a frame however many rooms are heard through it */
    #way(t,d){let sc=this._sp;if(!sc||sc.s!==t.start||sc.v!==this.version)sc=this._sp={s:t.start,v:this.version,m:new Map};let r=sc.m.get(d);if(r===undefined)sc.m.set(d,r=this.route(t,d.at));return r}
    spill(t,room){const {share}=this.shared(t);if(t.room===room||!this.doors.some(d=>(d.a===room.id||d.b===room.id)&&this.#way(t,d)))return null;const f=this.#flow(),out=this.#out(room);let win=null,all=0;for(const w of f.W){const much=share.get(w.to);if(!much||w.to===room)continue;let p=0;for(const [k,P] of out)p+=k*P[w.i];if(!p)continue;const d=w.d,r=this.#way(t,d);if(!r)continue;
        const own=[...r.loss],far=Math.max(.8,r.len),n=w.n,v=r.seen?t.start:r.turn,c=shine(w,v),amp=Math.sqrt(much*Math.min(1,p*room.A/(4*Math.PI)*c/Math.max(far*far,w.S/Math.PI)*(1+EVEN*Math.min(1,this.push))))/db(d.loss[1]),score=amp*db(own[1]);all+=score*score;if(!win||score>win.score)win={score,amp,loss:own,x:r.x,z:r.z,len:r.len,door:d}}
      if(win&&all){const k=Math.sqrt(all)/win.score;win.amp*=k;win.score*=k}return win}
    /* Places that break the usual rules. Guards are fooled by them too */
    #strange(t,q,a){const e=t.start,p=this.push,d=hyp(q.x-e.x,q.z-e.z),more=[],near=(v,full,none)=>clamp((none-v)/(none-full),0,1),hush=(l,k)=>l.map((v,i)=>v+k[i]);
      /* still water, cold night air: past a few metres a voice hardly fades. carry: 1 a still night, 0 ordinary, -1 a hot day, when sound bends up and away */
      /* just round the edge of something is still nearly in sight */let c=0;if(a.air&&this.rooms.some(r=>r.carry)){const D=a.air.doors,L=a.home.carry?a.home:a.here.carry?a.here:D.length===2&&[D[0].a,D[0].b].map(v=>this.byId[v]).find(r=>r?.carry&&(D[1].a===r.id||D[1].b===r.id));/* and a little way past its doorways, less and less over three metres */
        if(L){const past=(o,r)=>{if(r===L)return 1;const g=D.find(d=>(d.a===L.id||d.b===L.id)&&(d.a===r.id||d.b===r.id));return g?clamp(1-Math.abs(o[g.across==='x'?'z':'x']-g.mid)/3,0,1):0};c=D.length||a.home===a.here?L.carry*past(e,a.here)*past(q,a.home)*clamp(1-(a.air.len-d)/.5,0,1):0}}if(c>0){const B=20-6*p;a.air.gain=d<B?d:B*Math.pow(d/B,1-c*(.5+.06*p));a.air.loss=a.air.loss.map((l,i)=>l*(1-.85*c))}else if(c<0)a.air.loss=hush(a.air.loss,[9,16,28].map(v=>-v*c*clamp((d-15)/50,0,1))),a.far*=db(-22*c*clamp((d-15)/50,0,1));
      /* a curved wall passes a whisper along itself, both ways round */
      for(const w of this.curves){const reach=w.reach??1,hug=o=>{const k=hyp(o.x-w.x,o.z-w.z);return k>w.r+.6?0:near(w.r-k,reach,reach+1.5)},k=hug(e)*hug(q);if(k<.02)continue;const A=Math.atan2(e.x-w.x,e.z-w.z);let b=(Math.atan2(q.x-w.x,q.z-w.z)-A)%(2*Math.PI);if(b<0)b+=2*Math.PI;
        for(const [turn,arc] of [[1,b],[-1,2*Math.PI-b]]){const len=Math.max(.5,w.r*arc);more.push({id:w.id??'curve'+turn,key:'curve'+this.curves.indexOf(w)+turn,len,gain:Math.sqrt(2*len)/(1.6+1.6*p)/k,loss:[0,2,7],thin:500,late:len/343,again:2*Math.PI*w.r/343,x:e.x+turn*Math.cos(A)*1.6,z:e.z-turn*Math.sin(A)*1.6})}}
      /* a dome gathers what is said at one spot into another, the same distance the other side of the middle */
      for(const o of this.domes){const m={x:2*o.x-q.x,z:2*o.z-q.z},R=o.r??8,k=near(hyp(e.x-m.x,e.z-m.z),o.spot??.7,(o.spot??.7)+1.3)*near(hyp(q.x-o.x,q.z-o.z),R*.75,R);if(k<.02)continue;const u=hyp(e.x-o.x,e.z-o.z)||1;
        more.push({key:'dome'+this.domes.indexOf(o),len:d,gain:1.5/(.6+.4*p)/k,loss:[1,0,2],late:.02,x:e.x+(e.x-o.x)/u*.6,z:e.z+(e.z-o.z)/u*.6})}
      /* a concrete dish listens in one direction. Stand at its focus and the rest of the world drops away */
      for(const o of this.dishes){const k=near(hyp(e.x-o.x,e.z-o.z),.8,1.8);if(k<.02)continue;let off=Math.atan2(q.x-e.x,-(q.z-e.z))-o.h;off=Math.abs(Math.atan2(Math.sin(off),Math.cos(off)));const beam=near(off,(o.wide??.12),(o.wide??.12)*2.2),far=clamp((d-4)/6,0,1);
        if(a.air){const up=beam*far*k*(10+5*p);a.air.loss=a.air.loss.map((l,i)=>l-up*[.4,1,1][i]*(l>0||1)+(1-beam)*k*(4+4*p))}}
      /* one of you under water and the other not. Together under it, everything is close and clear */
      const w=Math.abs((e.under||0)-(q.under||0));if(w)for(const v of [a.air,a.wall,...more])if(v)v.loss=hush(v.loss,[15,25,48].map(l=>l*w));
      a.more=more;this.rule?.(a,q,e);return a}
    /* a sound just outside the map, such as a hand on a wall, belongs to the nearest air */
    #inside(q){if(!this.cover)return q;let best=null,far=1e9;for(const r of this.cover){const x=clamp(q.x,r.x[0]+.05,r.x[1]-.05),z=clamp(q.z,r.z[0]+.05,r.z[1]-.05),d=hyp(x-q.x,z-q.z);if(d<1e-6)return q;if(d<far){far=d;best={x,z}}}return far<4?{...q,...best}:q}
    /* everything that arrives. Gains are for a sound of 1 at one metre, before its own loudness */
    /* In a tunnel or a long corridor sound runs along the walls and carries much further than that. Add up its mirror images in the four long walls, each a little weaker for every wall it met and for the air on its way (Kang 1996, Building and Environment 31, 245; Li and Iu 2005, JASA 117, 1138, measured in a road tunnel).
       Leaves out the sound itself and its first echo off each wall, which are heard on their own. It is set against what the usual rule would make the whole room, so push still quietens it as it does any room. Worked out once for a room, and never quieter than the usual rule. Nothing changes until a room is 7 times as long as it is wide and high */
    #carry(r,d,b=1){const rule=Math.exp(-6.91*d/343/r.T[b]);if(r.tube===undefined){const X=r.x[1]-r.x[0],Z=r.z[1]-r.z[0],L=Math.max(X,Z),W=Math.min(X,Z),H=r.high,k=clamp((L/Math.sqrt(W*H)-7)/3,0,1);r.tube=null;
        if(k&&!r.round&&!r.dead)r.tube={k,at:[0,1,2].map(b=>{const T=r.T[b],air=AIR9[2*b+2],keep=Math.min(.999,Math.exp(-.161*W*H/(2*(W+H)*T)+4*W*H*air/4.343/(2*(W+H)))),S=2*(W*H+(W+H)*L),a=1-Math.exp(-.161*W*H*L/T/S),all=16*Math.PI*(1-a)/(S*a),N=Math.min(60,Math.ceil(-9/Math.log(Math.min(.95,keep)))),at=[];for(let i=0;i<20;i++){const z=1.5**i;let e=0;for(let m=0;m<=N;m++)for(let n=0;n<=N-m;n++){if(m+n<2)continue;const q=z*z+(m*W)**2+(n*H)**2;e+=(m?2:1)*(n?2:1)*keep**(m+n)*Math.pow(10,-air*Math.sqrt(q)/10)/q}
          /* or, once it is some way along, as one wave filling the tunnel from wall to wall, fading as fast as that pitch does */
          const pipe=2*Math.PI/(W*H)*Math.exp(-13.8155*z/343/T)*clamp((z-2*Math.max(W,H))/(4*Math.max(W,H)),0,1);at.push(Math.log(Math.max(e,pipe)/all)/2)}return at})}}
      if(!r.tube)return b===1?rule:null;const {k}=r.tube,at=r.tube.at[b],u=clamp(Math.log(Math.max(1,d))/Math.log(1.5),0,18.999),i=Math.floor(u),run=Math.exp(at[i]+(at[i+1]-at[i])*(u-i)),one=Math.exp(-6.91*d/343/r.T[1]);return run>rule?rule*Math.pow(run/rule,k):b===1?rule:one*Math.pow(rule/one,k)}
    /* another storey. storey: 1 is the floor above your head, -1 the one beneath. The floor passes what is said up there faintly, mostly bass, but a footstep shakes it, and the ceiling is what you hear. It also comes down the stairs, if there are any (stairs: [{x, z, to: 1}]) */
    #loud(x){return x?Math.max(db(x.loss[0])*.5,db(x.loss[1]))/Math.max(.5,x.gain??x.len):0}
    /* only two ways in are heard on their own, the loudest. The rest is added to the second, so nothing goes missing when they change places */
    #two(L){L=L.filter(Boolean).sort((x,y)=>this.#loud(y)-this.#loud(x));let [a,b]=L;for(const x of L.slice(2)){const k=Math.max(.5,b.gain??b.len)/Math.max(.5,x.gain??x.len);b={...b,loss:b.loss.map((l,i)=>-10*Math.log10(10**(-l/10)+k*k*10**(-x.loss[i]/10)))}}if(a&&!a.doors){if(b?.doors)[a,b]=[b,a];else a={...a,doors:[]}}return[a||null,b||null]}
    #storey(t,q){const n=q.storey,part=Math.abs(n)%1;if(part&&Math.abs(n)<1){ /* half way: on the stairs. The first few still shake the floor above, so what comes through the ceiling fades over them rather than stopping dead */
        const h=(this.stairs||[]).filter(h=>(h.to??1)*n>0).sort((a,b)=>hyp(a.x-q.x,a.z-q.z)-hyp(b.x-q.x,b.z-q.z))[0];if(!h)return this.arrive(t,{...q,storey:0});
        const y0=q.y??1.6,y=y0+((n>0?2.2:.2)-y0)*part,b=this.arrive(t,{...q,x:h.x,z:h.z,y,storey:0}),turn=[3,7,12].map(v=>v*(1+.4*this.push)*part),on=x=>x&&{...x,y,loss:x.loss.map((v,i)=>v+turn[i]),len:x.len+3.5*part,gain:(x.gain??x.len)+3.5*part,seen:x.seen&&part<.3},I=1+part*(Math.min(.7,Math.sqrt((h.w??1)*2.5/(4*Math.PI))/1.5)*db(turn[1])-1);
        const less=v=>v+45*(1-part),C=part>.02?this.#storey(t,{...q,storey:Math.sign(n),bare:true}):null,via=x=>x&&{...x,loss:x.loss.map(less)},two=this.#two([on(b.air),on(b.wall),via(C?.air),via(C?.wall)]),own=b.home===b.here?1:b.into,through=C?C.sent*db(less(0))/Math.max(1e-6,own):0,J=Math.min(1/Math.max(1e-6,own),Math.hypot(I,through));
        return{...b,air:two[0],wall:two[1],far:b.far*(b.home===b.here?J:1),into:b.into*J,rung:new Map([...b.rung].map(([k,v])=>[k,Math.min(1,v*J)])),dull:through>I?C.dull:turn}}
      const up=n>0,flat={...q,storey:0},r=this.at(q.x,q.z)||t.room,a=this.arrive(t,flat),m=(up?r.above??r.roof??r.wall:r.below??r.floor)||'wood',kind=FLOORS[m]?m:['carpet','cloth'].includes(m)?'carpet':['wood','plaster','books'].includes(m)?'wood':'stone',F=FLOORS[kind][q.impact?1:0],far=Math.abs(n)-1;
      const thick=F.map((v,i)=>r.open?[10,20,30][i]:v+far*[10,18,26][i]),y=up?r.open?r.high||4:(r.high||3)+far*2.7:-far*2.7,top=Math.max(.5,y-EAR),deep=x=>x&&{...x,y,loss:x.loss.map((v,i)=>v+thick[i]),seen:false,gain:hyp(x.gain??x.len,up?top:EAR-y)};
      let air=deep(a.air),wall=deep(a.wall),share=db(Math.min(thick[1],thick[0]+9)),dull=thick,sent=(a.home===a.here?1:a.into)*share;
      if(air&&a.air.seen)air.level=true;
      const ways=[air,wall];for(const h of q.bare?[]:this.stairs||[]){if((h.to??1)*n<=0)continue;const top=h.top||h,rest=hyp(q.x-top.x,q.z-top.z)+3.5*Math.abs(n),b=this.arrive(t,{x:h.x,z:h.z,y:up?2.2:.2});
        const turn=[3,7,12].map(v=>v*(1+.4*this.push)),down=x=>x&&{...x,y:up?2.2:.2,loss:x.loss.map((v,i)=>v+turn[i]*Math.abs(n)),seen:false,corner:x.corner||{x:h.x,z:h.z},len:x.len+rest,gain:(x.gain??x.len)+rest,stairs:true};ways.push(down(b.air),down(b.wall));
        const into=Math.min(.7,Math.sqrt((h.w??1)*2.5/(4*Math.PI))/Math.max(1,rest-2))*db(turn[1]),got=into*(b.home===a.here?1:b.into);if(got>sent)dull=turn;share=Math.min(1,Math.hypot(share,into));sent=Math.min(1,Math.hypot(sent,got))}
      [air,wall]=this.#two(ways);
      return{...a,air,wall,more:[],far:a.far*(a.home===a.here?sent:1),into:a.home===a.here?0:sent,rung:new Map([...a.rung].map(([k,v])=>[k,v*share])),dull,sent}}
    /* how loud a sound rings in every room, from its own outwards, by the openings that let most through. It depends on the sound alone, so nothing jumps as you walk from one part to another. What shut doors take off is counted along the way itself */
    /* How sound gets from room to room once it is ringing. Every opening lets through what falls on it: some of the ring of the room behind, and some straight across from that room's other openings, most of all from one it faces.
       So it runs on down a line of open doors, and little of it turns into a side room. All openings of a place are worked out together, both ways through each. over(i) is what comes in by each when a unit of sound sets out by opening i.
       Held against 184 recordings of a walk through a real building (realism/building.py) */
    #flow(){if(this.flows?.of===this.version)return this.flows;const W=[],A=new Map(this.rooms.map(r=>[r,r.A]));
      for(const d of this.doors){const S=d.w*(d.high??2.5)*db(d.loss[1])**2,n=d.across==='x'?'z':'x';for(const [to,of] of [[d.b,d.a],[d.a,d.b]]){const t=this.byId[to],o=this.byId[of],up=(t[n][0]+t[n][1])/2>d.mid?1:-1;W.push({d,to:t,of:o,S,n,up,i:W.length,x:d.at.x+(n==='x'?up*.12:0),z:d.at.z+(n==='z'?up*.12:0)})}}
      for(const w of W)A.set(w.of,A.get(w.of)+w.S);
      const N=W.length,G=new Float64Array(N*N),share=new Float64Array(N);if(this.eyes?.of!==this.shape||this.eyes.N!==N)this.eyes={of:this.shape,N,sees:[]};const sees=this.eyes.sees;
      for(const e of W)for(const w of W){if(w.of!==e.to||w.d===e.d)continue;/* e lets into the room that w leads out of */const dx=w.d.at.x-e.d.at.x,dz=w.d.at.z-e.d.at.z,q=hyp(dx,dz)||.01,c=Math.max(0,(e.n==='x'?dx:dz)*e.up/q),k=Math.max(0,(w.n==='x'?dx:dz)*w.up/q);if(!(c*k>0))continue;const id=e.i*N+w.i,back=W[w.i^1],to=sees[id]??=this.see(e,back)?1:0;if(to)share[e.i]+=G[w.i*N+e.i]=w.S*c*k/(Math.PI*q*q+(w.S+e.S)/2)}
      for(const e of W){const most=share[e.i]>.95?.95/share[e.i]:1;share[e.i]*=most;for(const w of W)if(w.of===e.to)G[w.i*N+e.i]=G[w.i*N+e.i]*most+w.S/A.get(w.of)*(1-share[e.i])}
      const cols=[];return this.flows={of:this.version,W,A,share,over:i=>{if(cols[i])return cols[i];const P=new Float64Array(N);let now=new Float64Array(N);now[i]=1;/* round and round until there is nothing left to pass on */for(let k=0;k<200;k++){let left=0;const next=new Float64Array(N);for(let e=0;e<N;e++){const v=now[e];if(!v)continue;P[e]+=v;for(let w=0;w<N;w++){const g=G[w*N+e];if(g){next[w]+=v*g;left+=v*g}}}now=next;if(left<1e-7)break}return cols[i]=P}}}
    /* what sets out from a room by each of its openings, when it rings or when a sound stands at q in it, and what then comes in by opening e */
    #out(home,q){const f=this.#flow(),o=[];for(const w of f.W)if(w.of===home){const u=w.S/f.A.get(home);let v=0;if(q){const n=w.n,far=Math.max(.5,hyp(w.d.at.x-q.x,w.d.at.z-q.z)),c=Math.abs(w.d.at[n]-q[n]),k=Math.max(c/far,.05);v=w.S*k/(4*Math.PI*far*far+w.S)*db(home.out?.[4]||0)**2}o.push([u,f.over(w.i),v])}return o}
    /* how strongly room r rings, against how it would with the sound in it, for whoever stands at e */
    #into(r,out,e){const f=this.flows,A=f.A.get(r);let p=0;for(const w of f.W)if(w.to===r){let u=0,v=0;for(const [k,P,l] of out){u+=k*P[w.i];v+=l*P[w.i]}if(!(u+v>0))continue;const far=hyp(w.d.at.x-e.x,w.d.at.z-e.z);
          p+=(u+v)*(1-f.share[w.i])*(r.open||r.tank||r.dead?1:this.#carry(r,far)**2);/* what the sound itself sends through, before any of it has bounced. The rest of what an opening gives off is spill's */p+=v*A/(4*Math.PI)*shine(w,e)/Math.max(far*far,w.S/Math.PI)}
      return Math.min(1,Math.sqrt(p*r.A/A*(1+EVEN*Math.min(1,this.push))))}
    #rings(q,home,t){const v=this.#near(q),e=t.start;if(v.rings?.home===home&&v.rings.e===e&&v.rings.x===e.x&&v.rings.z===e.z&&v.rings.of===this.version)return v.rings.got;const got=new Map([[home,1]]),out=this.#out(home,q);if(out.length){if(home!==t.room)got.set(t.room,this.#into(t.room,out,e));for(const r of this.shared(t).beside.keys())if(r!==home)got.set(r,this.#into(r,out,e))}v.rings={home,got,e,x:e.x,z:e.z,of:this.version};return got}
    arrive(t,q){if(q.storey)return this.#storey(t,q);q=this.#inside(q);const home=this.at(q.x,q.z),here=t.room,air=this.route(t,q),wall=air?.seen&&!air.loss.some(l=>l>20)?null:this.wall(t,q,air);let into=0;const rung=new Map;
      /* what gets into each room on the way: through a door comes some of the sound itself and some of the room before it, so a room two doors off rings less than the one next door */
      if(air){for(const [r,I] of this.#rings(q,home,t))rung.set(r,I);if(home!==here){const shut=air.doors.reduce((u,o)=>u+o.loss[1],0);into=Math.min(1,(rung.get(here)||0)/db(shut))}/* what a shut door takes off is counted where the sound is coloured */}
      /* the further off a sound is, the more of the room's answer is already over when it reaches you (Barron and Lee 1988) */
      /* the same from a doorway or the room next door, by how far it is from the sound to the opening */const long=air?(home===here?air.len:air.rest)||1:1,far=home.open&&!home.outdoor?Math.min(1,5/Math.max(1,long)):home.tank?1:home.outdoor?.reach?(1+long/home.outdoor.reach)**-1.2:this.#carry(home,long);
      /* down a tunnel each pitch carries as far as its own echo lasts: the bass goes on when the rest has gone */
      let fade=null,most=far;if(!home.open&&!home.tank&&!home.outdoor){const g=[0,2].map(b=>this.#carry(home,long,b));if(g[0]!=null){most=Math.max(g[0],far);fade=[0,20*Math.log10(most/far),20*Math.log10(most/Math.min(most,g[1]))]}
        /* measured walks through real doorways say that what comes out of an ordinary room next door isn't thinned like this. So it comes in as you come into the doorway */
        if(home!==here){const got=clamp(2*(this.shared(t).share.get(home)||0),0,1);most=1+(most-1)*got;if(fade)fade=fade.map(v=>v*got)}}
      return this.#strange(t,q,{home,here,air,wall,into,far:most,fade,rung})}
    /* A voice to follow. It comes from the way you would walk to reach it, a couple of metres along, never from the wall it happens to be behind. Every corner between you still takes something off, so it is clear when you have rounded one, but it is never lost.
       The way is the shortest on foot: down the middle of doorways, shut ones too (`pass: false` on a door says you can't go that way), and by the stairs to another storey */
    #room(x,z,body=.27){if(this.props.some(p=>!p.leaf&&p.part!==0&&this.in(p,x,z,-body)))return false;if(this.cover)return this.cover.some(r=>this.in(r,x,z))&&[[body,0],[-body,0],[0,body],[0,-body]].every(([i,j])=>this.cover.some(r=>this.in(r,x+i,z+j)));
      return this.rooms.some(r=>r.round?((x-(r.x[0]+r.x[1])/2)/((r.x[1]-r.x[0])/2-body))**2+((z-(r.z[0]+r.z[1])/2)/((r.z[1]-r.z[0])/2-body))**2<=1:this.in(r,x,z,body))||this.doors.some(d=>{if(d.pass===false||d.bare)return false;const n=d.across==='x'?'z':'x',p={x,z};return p[n]>=d.deep[0]-body-.05&&p[n]<=d.deep[1]+body+.05&&Math.abs(p[d.across]-d.at[d.across])<=Math.max(.1,d.w/2-body)})}
    /* pull a way tight at your end: straight to the furthest point of it you could walk straight to. So it slides round a corner as you come to it, where going from post to post it would hop */
    #taut(e,way){for(let i=way.length-1;i>0;i--){const a=way[i-1],b=way[i];if(!this.#stroll(e,a))continue;const on=u=>({x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u}),l=hyp(b.x-a.x,b.z-a.z);if(l<1e-6||this.#stroll(e,b))return way.slice(i);let lo=0,hi=1;for(let u=.25/l;u<1;u+=Math.max(.25/l,u*.25))if(this.#stroll(e,on(u)))lo=u;else{hi=u;break}while((hi-lo)*l>.02){const m=(lo+hi)/2;if(this.#stroll(e,on(m)))lo=m;else hi=m}return[on(lo),...way.slice(i)]}return way}
    #stroll(a,b){const l=hyp(b.x-a.x,b.z-a.z),n=Math.ceil(l/.14);/* long strides first, because most ways that fail do so in plenty of places */for(let k=n>8?9:1;k;k=k>1?1:0)for(let i=k;i<=n;i+=k)if((k>1||n<=8||i%9)&&!this.#room(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false;return true}
    walk(){this.#feet()}
    #feet(){if(this.path?.of===this.version)return this.path.N;const N=[],add=(x,z)=>{if(this.#room(x,z)&&!N.some(n=>hyp(n.x-x,n.z-z)<.05))N.push({x,z,to:[]})},o=.42;
      for(const d of this.doors){if(d.pass===false||d.bare)continue;for(const v of [d.deep[0]-.5,d.mid,d.deep[1]+.5])d.across==='x'?add(d.at.x,v):add(v,d.at.z)}
      for(const p of this.props)if(!p.leaf&&p.part!==0)for(const x of [p.x[0]-o,p.x[1]+o])for(const z of [p.z[0]-o,p.z[1]+o])add(x,z);
      for(const e of this.edges)if(e.wall)add(e.x-e.wall.x*o,e.z-e.wall.z*o);
      N.forEach((a,i)=>{a.i=i;for(let j=0;j<i;j++)if(this.#stroll(a,N[j])){const l=hyp(a.x-N[j].x,a.z-N[j].z);a.to.push([N[j],l]);N[j].to.push([a,l])}});this.path={of:this.version,N};return N}
    lead(t,q,a){const e=t.start,N=this.#feet(),NEAR=1;const up=q.storey||0,part=Math.min(1,Math.abs(up)),flights=up?(this.stairs||[]).map(h=>(h.to??1)*up>0?h:part<1?{...h,...h.top,top:{x:h.x,z:h.z}}:null).filter(Boolean):[];let to=this.#inside(q),stair=null;if(up&&!flights.length)return a;
      let T=t.walk;if(!T){const D=N.map(()=>1e9),P=N.map(()=>null),done=new Set,reach=ok=>{let any=false;for(const n of N)if(ok(n)){D[n.i]=hyp(n.x-e.x,n.z-e.z);any=true}return any};reach(n=>this.#stroll(e,n))||reach(n=>this.see(e,n));
        for(;;){let k=-1;for(let i=0;i<N.length;i++)if(!done.has(i)&&D[i]<1e9&&(k<0||D[i]<D[k]))k=i;if(k<0)break;done.add(k);for(const [n,l] of N[k].to)if(D[k]+l<D[n.i]){D[n.i]=D[k]+l;P[n.i]=N[k]}}T=t.walk={D,P}}
      const go=to=>{let way=[to],len=hyp(to.x-e.x,to.z-e.z);const sight=!!this.see(e,to),straight=this.#stroll(e,to);
        if(!straight){const by=ok=>{let best=1e9,n=null;for(const m of N)if(T.D[m.i]<best){const l=T.D[m.i]+hyp(m.x-to.x,m.z-to.z);if(l<best&&ok(m)){best=l;n=m}}return n&&[n,best]},near=()=>{let n=null,far=1e9;for(const m of N)if(T.D[m.i]<1e9){const l=hyp(m.x-to.x,m.z-to.z);if(l<far){far=l;n=m}}return n&&[n,T.D[n.i]+far]},f=by(m=>this.#stroll(m,to))||by(m=>this.see(m,to))||near();if(f&&!(sight&&f[1]>len*1.6+(q.led?.of!==this.version?3:q.led.direct?2:4))){let n=f[0];len=f[1];for(;n;n=T.P[n.i])way.unshift(n)}else if(!sight)return null}
        /* the way you go is the last one unless another is a metre shorter, so two that are level don't take turns */
        const was=up?null:q.led;let kept=null;if(was&&was.of===this.version&&way.length>1&&was.way.length){const W=was.way;for(let k=W.length-1;k>=0&&this.#stroll(W[W.length-1],to);k--)if(this.#stroll(e,W[k])){const w=[...W.slice(k),to];let l=0,p=e;for(const n of w){l+=hyp(n.x-p.x,n.z-p.z);p=n}if(l<len+1){kept=w;len=l}break}}if(kept)way=kept;if(!up)q.led={...q.led,of:this.version,way:way.slice(0,-1),direct:sight&&way.length===1&&!straight};
        return{way:this.#taut(e,way),len,sight}};
      /* to another storey: by whichever flight makes the shortest way, to its foot and then up it. Whoever is on the stairs is at the foot of them until you can see them, and if it is you who is climbing, the top comes first */
      const along=(h,p)=>{const b=h.top||h,X=b.x-h.x,Z=b.z-h.z,l=X*X+Z*Z,u=l?clamp(((p.x-h.x)*X+(p.z-h.z)*Z)/l,0,1):0;return{u,off:hyp(h.x+X*u-p.x,h.z+Z*u-p.z)}},me=h=>{const l=along(h,e);return l.off<.6&&Math.abs(l.u-1+part)<.25},on=h=>along(h,q).off<1&&!me(h),mid=h=>part<1&&!on(h);let g=null,climb=null;
      if(up){let best=1e9;for(const h of flights){const top=h.top||h,w=mid(h)?{way:[],len:hyp(top.x-e.x,top.z-e.z),sight:true}:go(h);if(!w)continue;const l=w.len+(part<1&&on(h)?0:hyp(q.x-top.x,q.z-top.z));if(l<best){best=l;g=w;stair=h}}if(!g)return a;const top=stair.top||stair;if(part<1&&on(stair)){climb=[q];g={...g,len:g.len+hyp(q.x-stair.x,q.z-stair.z)}}else{climb=[top,q];g={...g,len:g.len+(mid(stair)?0:3.5)+1.4*hyp(q.x-top.x,q.z-top.z)/* the walls up there aren't on this map, and the way is never straight */}}}else g=go(to);if(!g)return a;
      const {way,sight}=g,span=w=>{let l=0,p=e;for(const n of w){l+=hyp(n.x-p.x,n.z-p.z);p=n}return l},len=up?g.len:span(way);
      /* what the turns take, and any shut door, but only so much */
      let turn=0,shut=[0,0,0];const pts=[e,...way];for(let i=1;i<pts.length-1;i++)turn+=Math.min(1.2,this.#turn(pts[i-1],pts[i],pts[i+1]));/* going round what stands between two who can nearly see each other is hardly a turn */turn*=clamp((len-hyp(to.x-e.x,to.z-e.z))/1.5,0,1);if(stair)turn+=1.6*part;for(const d of a.air?.doors||[])for(let i=0;i<3;i++)shut[i]+=d.loss[i];
      const soft=(v,top)=>top*(1-Math.exp(-v/top)),air=this.#air(len),loss=[3,5,9].map((v,i)=>soft(v*turn*(.5+.5*this.push)+shut[i]*.6+air[i]*.5,[8,12,20][i]));
      /* two and a half metres along it at most, or up to where it turns. Up a flight only once you are at its foot, or you would walk in under it, and never past the top before you are up there */
      let at=way[0]||climb[0];const l=hyp(at.x-e.x,at.z-e.z);if(l>2.5)at={x:e.x+(at.x-e.x)*2.5/l,z:e.z+(at.z-e.z)*2.5/l};else if(way.length>1&&l<NEAR){/* turning on the spot at a corner would throw the voice round you, so it starts to lean into the turn a little before */let rest=NEAR-l,p=way[0];for(const n of way.slice(1)){const L=hyp(n.x-p.x,n.z-p.z)||1e-6,u=Math.min(1,rest/L);at={x:p.x+(n.x-p.x)*u,z:p.z+(n.z-p.z)*u};rest-=L*u;p=n;if(rest<=1e-6)break}}else if(way.length===1&&climb){const n=climb[0],k=2.5*clamp((.45-hyp(stair.x-e.x,stair.z-e.z))/.25,0,1),L=hyp(n.x-at.x,n.z-at.z)||1e-6,u=Math.min(1,Math.min(2.5-l,k)/L);at={x:at.x+(n.x-at.x)*u,z:at.z+(n.z-at.z)*u}}
      const far=hyp(at.x-e.x,at.z-e.z)||1e-6,d=Math.max(.6,len),seen=way.length===1&&!stair,y=stair?1.6+Math.sign(up)*part*clamp(1-(len-6)/10,0,1)*.9:undefined;
      /* and it comes and goes gently: however suddenly the way changes, no more than a decibel and a half at a time, unless one of you has been put somewhere else */
      let gain=len<6?len:6*Math.pow(len/6,.55);{const m=q.led||={},want=20*Math.log10(Math.max(.5,gain))+loss[1],l=m.ease,near=l&&hyp(l.x-e.x,l.z-e.z)<.6&&hyp(l.X-q.x,l.Z-q.z)<.6,is=near?clamp(want,l.is-1.5,l.is+1.5):want;gain*=db(want-is);m.ease={x:e.x,z:e.z,X:q.x,Z:q.z,is}}
      return{...a,wall:null,more:[],air:{...a.air,doors:a.air?.doors||[],len,loss,seen,corner:seen?null:{x:at.x,z:at.z},gain,x:seen?to.x:e.x+(at.x-e.x)/far*d,z:seen?to.z:e.z+(at.z-e.z)/far*d,...(y===undefined?{}:{y})},way}}
    /* how much of a sound that rings I in a room gets through one of its doors, for a sound this far from the door */
    leak(I,r,d,far){const k=Math.min(1,this.push);return Math.min(1,I,Math.sqrt((d?d.w*d.high:4)*(1+k)/(4*Math.PI)*(1/Math.max(.8,far)**2+I*I*r.E[1]*(.25+.15*k))))}
    /* near an open doorway you begin to hear the next room as if you were in it: how much of each room, and through which door */
    shared(t){return t.near??=this.share(t.room,t.start)}
    share(L,e){const share=new Map([[L,1]]),beside=new Map;for(const d of this.doors){const o=d.a===L.id?d.b:d.b===L.id?d.a:null;if(!o)continue;const n=d.across==='x'?'z':'x',away=Math.abs(e[n]-d.at[n]),side=Math.max(0,Math.abs(e[d.across]-d.at[d.across])-d.w*.3);/* half and half on the middle line of any opening you can stand in. The less open it is, the nearer you have to be */const s=.5*clamp(1-Math.hypot(away,side*1.5)/((d.kind==='curtain'?.3:.15)*(1-d.open)+1.1*d.open),0,1),r=this.byId[o];if(s>0){beside.set(r,d);share.set(r,Math.max(share.get(r)||0,s));share.set(L,Math.min(share.get(L),1-s))}}/* on an open floor the parts meet along any line at all, not only where the seam is written down */
      if(this.cover)for(let i=0;i<8;i++){const dx=Math.sin(i*Math.PI/4),dz=Math.cos(i*Math.PI/4),on=l=>this.at(e.x+dx*l,e.z+dz*l);for(let l=.275;l<=1.1;l+=.275){const r=on(l);if(r===L)continue;let lo=l-.275,hi=l;for(let k=0;k<6;k++){const m=(lo+hi)/2;if(on(m)===L)lo=m;else hi=m}if(!this.cover.some(c=>this.in(c,e.x+dx*hi,e.z+dz*hi)))break;const d=this.doors.find(d=>d.bare&&(d.a===L.id&&d.b===r.id||d.b===L.id&&d.a===r.id))||null;const s=.5*(1-hi/1.1);if(s>(share.get(r)||0)){beside.set(r,d);share.set(r,s);share.set(L,Math.min(share.get(L),1-s))}break}}
      return{share,beside}}
    /* one number for how much gets there, for guards. ref: how much an echoing room gives a sound away */
    level(t,q,rooms=.5){const a=this.arrive(t,q);let e=0,from=null;if(a.air){const g=(db(a.air.loss[1])/Math.max(.5,a.air.gain??a.air.len))**2;e+=g;from=a.air.corner||{x:q.x,z:q.z}}if(a.wall){const g=(db(a.wall.loss[1])/Math.max(.5,a.wall.len))**2;if(!a.air||g>e*2)from={x:q.x,z:q.z};e+=g}
      for(const m of a.more){const g=(db(m.loss[1])/Math.max(.5,m.gain))**2;if(g>e*2)from={x:m.x,z:m.z};e+=g}
      const k=rooms*rooms*db(25*Math.abs((t.start.under||0)-(q.under||0)))**2;const shut=a.air?.doors?.reduce((u,o)=>u+o.loss[1],0)||0,lost=db(shut+round(Math.max(0,(a.air?.loss[1]||0)-shut))),{share,beside}=t.room===a.here?this.shared(t):this.share(a.here,t.start),got=share.get(a.home)||0;/* the same blend from room to room in a doorway that the player hears */
      for(const [r,much] of share){const I=r===a.home?a.far:(r===a.here?a.into:a.rung?.get(r)??this.leak(a.home===a.here?1:a.into,a.here,beside.get(r),a.air?a.air.len:99))*lost;e+=much*I*I*r.E[1]*k}
      if(a.home!==a.here&&got<.5){const s=this.spill(t,a.home);if(s)e+=(1-2*got)*(s.amp*db(s.loss[1])*a.far)**2*a.home.E[1]*k}
      return{e,from:from||{x:q.x,z:q.z},a}}
    /* the flat surface on each side of a pair of ears that sends back a first echo: the wall of the room, or something broad standing nearer. Distance, what it is made of, and where along it there is anything */
    sides(e){const r=this.at(e.x,e.z),box=!this.cover&&!r.round&&!r.dead&&this.in(r,e.x,e.z),O=[['x',-1],['x',1],['z',-1],['z',1]];if(!box||r.open&&!r.outdoor?.walls)return null;
      return O.map(([ax,s])=>{const w=ax==='x'?'z':'x',at=r[ax][s<0?0:1];let o={ax,s,at,d:Math.max(.2,(at-e[ax])*s),lo:r[w][0],hi:r[w][1],mat:r.outdoor&&!r.outdoor.walls.includes(ax)?'sky':r.wall};
        for(const p of this.props){if(p.high<1.4||p[w][1]-p[w][0]<1.2||e[w]<p[w][0]||e[w]>p[w][1])continue;const f=p[ax][s<0?1:0],d=(f-e[ax])*s;if(d>.05&&d<o.d)o={ax,s,at:f,d,lo:p[w][0],hi:p[w][1],mat:p.mat,prop:p}}
        return o})}
    /* how much of each of them one sound can use: the place it would bounce has to be there, and in plain view of both. The edge of an opening is a blend a few tens of centimetres wide, as it is for real sound */
    bounce(sides,e,q){const here=this.at(e.x,e.z),D=this.doors,R=this.rooms,P0=this.props,out=new Array(sides.length);
      for(let i=0;i<sides.length;i++){const o=sides[i],ax=o.ax,s=o.s,at=o.at,xAx=ax==='x',w=xAx?'z':'x',a=(at-(xAx?e.x:e.z))*s,b=(at-(xAx?q.x:q.z))*s;if(b<=0||a<=0){out[i]=0;continue}
        const ew=xAx?e.z:e.x,c=ew+((xAx?q.z:q.x)-ew)*(a/(a+b)),m=.35,d1=c-o.lo,d2=o.hi-c;let k=o.prop?clamp(((d1<d2?d1:d2)+m)/(2*m),0,1):1;
        if(!o.prop){for(let j=0;j<D.length;j++){const d=D[j];if(d.across===w){const da=d.at[ax]-at,dd=d.deep[1]-d.deep[0];if((da<0?-da:da)<=(dd<0?-dd:dd)/2+.3){const s1=c-d.span[0],s2=d.span[1]-c;k*=1-d.open*clamp(((s1<s2?s1:s2)+m)/(2*m),0,1)}}}
          const px=xAx?at+s*.3:c,pz=xAx?c:at+s*.3;for(let j=0;j<R.length;j++){const r=R[j];if(r!==here&&this.in(r,px,pz)){let hasD=false;for(let l=0;l<D.length;l++)if(D[l].a===r.id||D[l].b===r.id){hasD=true;break}if(!hasD)k=0}}} /* rooms that run into each other have no wall there */
        if(k<.02){out[i]=0;continue}const cw=clamp(c,o.lo+.05,o.hi-.05),P=xAx?{x:at-s*.06,z:cw,y:EAR}:{x:cw,z:at-s*.06,y:EAR};let hid=false;
        for(let j=0;j<P0.length;j++){const p=P0[j];if(p!==o.prop&&(this.#blocks(p,e,P)||this.#blocks(p,q,P))){hid=true;break}}out[i]=hid?0:k}return out}
    /* What a single click brings back: every flat surface in plain view of p, as strips. A door standing open is a gap between two of them, and what is beyond it a strip of its own */
    faces(p){const key=[p.x,p.z,this.version].join();if(this.seen?.key===key)return this.seen.F;
      const far=60,e={x:p.x,z:p.z},ray=t=>{const X=Math.sin(t),Z=-Math.cos(t),b={x:e.x+X*far,z:e.z+Z*far},parts=[];
          /* where it leaves a box, and through which side */
          const side=(o,u,out,m=0)=>{for(const [ax,v] of [['x',X],['z',Z]])for(const i of [0,1])if(Math.abs(v)>1e-9&&(v>0)===(out?i===1:i===0)&&Math.abs((o[ax][i]+(i?-m:m)-e[ax])/v/far-u)<1e-7)return{ax,s:Math.sign(v),at:o[ax][i]};return null};
          const thin=this.cover?0:EPS;for(const r of this.cover||this.rooms){const c=r.round&&!this.cover?this.#arc(r,e,b):this.#cut(e,b,r.x,r.z,thin)?[cutS,cutE]:null;if(c)parts.push([...c,r,thin])}
          let hit={u:9};for(const d of this.doors){if(!this.#cut(e,b,d.box.x,d.box.z,0))continue;const n=d.across==='x'?'z':'x',v=n==='x'?X:Z,shut=clamp(1-2*d.open,0,1);if(shut>0){const u=(d.mid-e[n])/v/far;if(u>1e-4&&u<hit.u&&u>=cutS-1e-9&&u<=cutE+1e-9)hit={u,ax:n,s:Math.sign(v),at:d.mid,mat:d.mat??(d.kind==='curtain'?'cloth':'wood'),k:shut,by:d}}parts.push([cutS,cutE,d.box,0])}
          for(const o of this.props){if(o.part===0||o.high<1.2)continue;if(this.#cut(e,b,o.x,o.z,0)&&cutS>1e-6&&cutS<hit.u){const f=side(o,cutS,false);if(f)hit={u:cutS,...f,mat:o.mat,k:o.part??1,by:o,high:o.high}}}
          parts.sort((a,b)=>a[0]-b[0]);let at=0,last=null,m=0;for(const [s,z,o,n] of parts){if(s>at+EPS/far+(at===0?.06/far:0))break;if(z>at){at=z;last=o;m=n}}
          if(at<hit.u&&last&&at<1){const f=last.round?{ax:'x',s:0,at:0,curve:last}:side(last,at,true,m);if(f){const r=this.at(e.x+X*(at*far-.02),e.z+Z*(at*far-.02)),o=r.outdoor;hit={u:at,...f,at:+f.at.toFixed(3),k:r.dead?0:1,mat:r.open&&!this.cover&&!(o?.walls?.includes(f.ax))?'sky':r.wall,high:r.open?r.outdoor?.high??r.high:r.high,room:r}}}
          if(hit.u>1)return null;hit.x=e.x+X*hit.u*far;hit.z=e.z+Z*hit.u*far;return hit},
        same=(a,b)=>a&&b&&a.ax===b.ax&&a.s===b.s&&Math.abs(a.at-b.at)<.02&&a.curve===b.curve&&a.by===b.by&&a.mat===b.mat,N=180,H=[];
      for(let i=0;i<N;i++)H.push([(i+.013)*2*Math.PI/N]);for(const h of H)h[1]=ray(h[0]);
      const F=[];let run=null;const first=H.findIndex((h,i)=>!same(h[1],H[(i+N-1)%N][1])),close=(a,b,want)=>{let lo=a[0],hi=b[0],best=want;if(hi<lo)hi+=2*Math.PI;for(let i=0;i<9;i++){const m=(lo+hi)/2,h=ray(m);if(same(h,want)===(want===a[1])){if(same(h,want))best=h;lo=m}else{if(same(h,want))best=h;hi=m}}return best};
      for(let j=0;j<N;j++){const i=(Math.max(0,first)+j)%N,h=H[i],was=H[(i+N-1)%N],next=H[(i+1)%N];if(!h[1])continue;
        if(!same(h[1],was[1])||!run){const b=close(was,h,h[1]);run={...h[1],pts:[b]};F.push(run)}run.pts.push(h[1]);if(!same(h[1],next[1])){run.pts.push(close(h,next,h[1]));run=null}}
      for(const f of F){if(f.curve){/* a curved wall: from which bearing, seen from its middle, to which */const r=f.curve,X=(r.x[0]+r.x[1])/2,Z=(r.z[0]+r.z[1])/2,l=f.pts.map(q=>Math.atan2(q.x-X,q.z-Z));for(let i=1;i<l.length;i++)l[i]=l[i-1]+Math.atan2(Math.sin(l[i]-l[i-1]),Math.cos(l[i]-l[i-1]));f.lo=Math.min(...l);f.hi=Math.max(...l);if(first<0){f.lo=-1e3;f.hi=1e3}delete f.pts;continue}const w=f.w=f.ax==='x'?'z':'x',l=f.pts.map(q=>q[w]);f.lo=Math.min(...l);f.hi=Math.max(...l);delete f.pts}
      const out=F.filter(f=>f.k>.02&&f.hi-f.lo>(f.curve?.02:.08));this.seen={key,F:out};return out}
    /* the part of a line inside a round room */
    #arc(r,a,b){const X=(r.x[1]-r.x[0])/2,Z=(r.z[1]-r.z[0])/2,x=(a.x-r.x[0]-X)/X,z=(a.z-r.z[0]-Z)/Z,u=(b.x-a.x)/X,v=(b.z-a.z)/Z,A=u*u+v*v,B=x*u+z*v,C=x*x+z*z-1,D=B*B-A*C;if(D<=0)return null;const w=Math.sqrt(D),s=Math.max(0,(-B-w)/A),e=Math.min(1,(-B+w)/A);return s<e?[s,e]:null}
    /* What a curved wall sends back: from each place on it where a mirror would show you, louder the nearer you are to where it gathers sound, up to 10 dB in the middle of the room */
    #curved(f,e,q,wide){const r=f.curve,X=(r.x[1]-r.x[0])/2,Z=(r.z[1]-r.z[0])/2,cx=r.x[0]+X,cz=r.z[0]+Z,R=Math.sqrt(X*Z),at=t=>{const s=Math.sin(t),c=Math.cos(t),k=1/Math.hypot(s/X,c/Z);return{x:cx+s*k,z:cz+c*k}},way=t=>{const p=at(t);return hyp(p.x-e.x,p.z-e.z)+hyp(p.x-q.x,p.z-q.z)},N=48,L=[...Array(N)].map((_,i)=>way(i*2*Math.PI/N)),out=[],m=mat(f.mat),even=Math.max(...L)-Math.min(...L)<.05/* in the very middle it comes from all round */;
      const best=(t,far)=>{let lo=t-2*Math.PI/N,hi=t+2*Math.PI/N;for(let i=0;i<18;i++){const a=lo+(hi-lo)*.382,b=lo+(hi-lo)*.618;if(way(a)<way(b)!==far)hi=b;else lo=a}return(lo+hi)/2};
      for(let i=0;i<N;i++){const p=L[(i+N-1)%N],n=L[(i+1)%N],low=L[i]<p&&L[i]<=n,top=L[i]>p&&L[i]>=n;let T=null;if(even){if(i%(N/2))continue;T=i*2*Math.PI/N}else if(low||top)T=best(i*2*Math.PI/N,top);else continue;const P=at(T),a=hyp(P.x-e.x,P.z-e.z),b=hyp(P.x-q.x,P.z-q.z),mid=(f.lo+f.hi)/2,t=mid+Math.atan2(Math.sin(T-mid),Math.cos(T-mid)),gather=Math.min(3.2,1/Math.sqrt(Math.max(1e-3,Math.abs(1-2*a*b/((a+b)*R))))),strip=f.lo<-99?null:{lo:f.lo*R,hi:f.hi*R};if(a<.05||b<.05)continue;
        const loss=[1.372,.343,.0858].map((lam,i)=>-20*Math.log10(Math.max(1e-3,strip?this.#strip(strip,t*R,Math.max(.12,a),Math.max(.12,b),lam):1)*gather)-10*Math.log10(Math.max(.001,1-m.soak[i]))*(1+2*wide)+.13*(i===2)*(a+b));if(strip&&(t<f.lo-.3||t>f.hi+.3)||!f.k)continue;
        out.push({x:P.x+(cx-P.x)*.05/R,z:P.z+(cz-P.z)*.05/R,y:EAR,len:a+b,far:(a+b)/2,loss,mat:f.mat,round:true})}
      return out}
    /* How much of a whole wall's answer a strip gives, 0 to 1, at one pitch: all of it when the place a mirror would show you is well inside, half when that is right on the end, and less and less, the low notes last to go, as it moves off. That is why a doorway sounds hollow and dull, and not silent (Fresnel's sums) */
    #strip(f,c,a,b,lam){const k=Math.sqrt(2/lam*(1/a+1/b)),E=y=>{const v=Math.abs(y)*k;return Math.hypot((1+.926*v)/(2+1.792*v+3.104*v*v),1/(2+4.142*v+3.492*v*v+6.67*v**3))/Math.SQRT2},l=c-f.lo,h=f.hi-c;return l>=0&&h>=0?Math.max(0,1-E(l)-E(h)):l<0?Math.max(0,E(l)-E(h)):Math.max(0,E(h)-E(l))}
    /* the answers to a click made at q and heard at e: which way each comes from, how far the sound went, and what it lost on the way at 250 Hz, 1 kHz and 4 kHz. wide: how far apart hard and soft are pushed */
    clicked(e,q=e,wide=1){const out=[];for(const f of this.faces(e)){if(f.curve){for(const o of this.#curved(f,e,q,wide))if(this.see(q,o))out.push(o);continue}const {ax,s,w}=f,a=Math.max(.12,(f.at-e[ax])*s),b=(f.at-q[ax])*s;if(b<=.05)continue;const m=mat(f.mat),c=e[w]+(q[w]-e[w])*a/(a+b),x=clamp(c,f.lo,f.hi),P={[ax]:f.at-s*.05,[w]:clamp(x,Math.min(f.lo+.05,x),Math.max(f.hi-.05,x)),y:EAR},len=hyp(a,x-e[w])+hyp(b,x-q[w]);
        if(q!==e&&hyp(q.x-e.x,q.z-e.z)>.3&&!this.see(q,P))continue;
        const loss=[1.372,.343,.0858].map((lam,i)=>{let g=this.#strip(f,c,a,b,lam);if(f.by&&!f.by.across&&f.high<3)g*=this.#strip({lo:-EAR,hi:f.high-EAR},0,a,b,lam);return Math.min(60,-20*Math.log10(Math.max(1e-3,g*f.k))-10*Math.log10(Math.max(.001,1-m.soak[i]))*(1+2*wide)+.13*(i===2)*len)});
        out.push({x:P.x,z:P.z,y:EAR,len,far:len/2,loss,mat:f.mat,ax,s,at:f.at,lo:f.lo,hi:f.hi,by:f.by})}
      /* a dome over your head gathers a click and sends it straight back down, if you are under the middle of it */
      for(const o of this.domes){const h=this.at(e.x,e.z),off=Math.max(hyp(e.x-o.x,e.z-o.z),hyp(q.x-o.x,q.z-o.z)),k=clamp(((o.spot??.7)+1.3-off)/1.3,0,1),up=(h.high??6)-EAR;if(k<.05||up<.5)continue;const m=mat(h.roof??h.wall);out.push({x:o.x,z:o.z,y:h.high,len:2*up,far:up,mat:h.roof??h.wall,round:true,loss:[0,1,2].map(i=>-10-20*Math.log10(k)-10*Math.log10(Math.max(.001,1-m.soak[i]))+.13*(i===2)*2*up)})}
      return out.sort((x,y)=>this.#strong(y)-this.#strong(x))}
    #strong(o){return db((o.loss[1]+o.loss[2])/2)/Math.max(.3,o.len)}
    /* metres to the first surface on each side, looking through open doorways */
    around(x,z){const step=(dx,dz)=>{let d=0;const a={x,z};while(d<28){const n=d+.5;const s=this.see(a,{x:x+dx*n,z:z+dz*n});if(!s||s.doors.some(o=>o.open<.5))break;d=n}let lo=d,hi=d+.5;for(let i=0;i<8;i++){const m=(lo+hi)/2,s=this.see(a,{x:x+dx*m,z:z+dz*m});if(s&&!s.doors.some(o=>o.open<.5))lo=m;else hi=m}return Math.max(.3,lo)};return{left:step(-1,0),right:step(1,0),front:step(0,-1),back:step(0,1)}}
  }
  /* a steady note between two walls has loud and silent places, half a wavelength apart: hum {hz, along:'x' or 'z', from: where the wall is} */
  const hum=(h,p)=>h?Math.max(.05,Math.abs(Math.cos(2*Math.PI*h.hz/343*(p[h.along||'x']-(h.from||0))))):1;
  return{Space,materials,db,EAR,hum,OCT,round,TOLD};
})();
globalThis.PBSpace=PBSpace;

const PBWorld=(()=>{
  /* Safari's engine throws away what we write on a volume, a pitch or a delay (`want`, where it is heading) when it tidies memory, even while the node is playing, unless something still points to it. So the node itself points to it. Every node made here goes through this */
  const held=n=>{n.held=[n.gain,n.frequency,n.delayTime];return n};
  /* a filter that works itself out once a block, every 2.7 thousandths of a second, and not at every sample while something moves. That was a tenth of the whole cost */
  const slow=f=>{for(const p of [f.frequency,f.detune,f.Q,f.gain])try{p.automationRate='k-rate'}catch(e){}return f};
  const {Space,db,EAR,hum}=PBSpace,base=new URL('.',document.currentScript?.src||location.href),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),QUIET=8e-4;
  /* three losses as one volume and one low-pass */
  /* Bass, middle and treble each lose what the sums say: a shelf takes the middle down, and a low-pass the rest. Going round a corner loses 3 dB an octave, not a cliff, so words stay words */
  const middle=loss=>-clamp(loss[1]-loss[0],-12,40),above=loss=>cutoff([0,0,Math.max(0,loss[2]-loss[1])]);
  const cutoff=loss=>{if(!loss)return 20000;const r=Math.max(0,loss[2]-loss[0]);return r<.15?20000:clamp(4000/Math.pow(Math.pow(10,r/10)-1,.25),90,20000)};
  /* what a talker sends off to one side, in decibels less than straight ahead, at 250 Hz, 1 kHz and 4 kHz: men and women averaged, every 45 degrees from the front to the back (Acta Acustica 2026, aacus260033, table B.3) */
  const TALK=[[0,0,1.6,3.5,5],[0,.2,0,6.2,6.2],[0,2.1,5.8,13.2,15.4]],mouth=(x,y,z,h)=>{const d=Math.hypot(x,y,z)||1,t=Math.acos(clamp((x*Math.sin(h)-z*Math.cos(h))/d,-1,1))*4/Math.PI,i=Math.min(3,Math.floor(t));return TALK.map(a=>a[i]+(a[i+1]-a[i])*(t-i))};
  /* A room's late sound. The same room always sounds the same.
     How long each pitch lasts comes from the walls and the air (Space.tone), smoothly from the deep bass to 16 kHz.
     The start is shaped by the room: the third and later reflections of a box this size arrive one by one, blurred by rough walls, and close up into an even wash (pb3d plays the first two, from their true places).
     The two ears agree in the bass and not at all above about 600 Hz, as measured on a dummy head in real halls.
     Below the pitch where a small room's own notes run together, those notes are played one by one. */
  /* the gap before a room answers: this share is in the room's own sound, the rest is added for things close by. Something far off has none */
  /* no wall is the same all over: a door, a shelf, a window, a notice board. So what it throws back changes as the place it bounces off moves along it, more so for treble, as it does in every room measured at several places. Decibels for bass, middle and treble at a place on one surface, the same each time */
  const PATCH=[1,2,3],lot=(a,b,c)=>{let h=Math.imul(a,374761393)^Math.imul(b,668265263)^Math.imul(c,2147483629);h=Math.imul(h^h>>>13,1274126177);h=Math.imul(h^h>>>16,2246822519);return((h^h>>>15)>>>0)/2147483648-1},
    lay=(u,v,k)=>{const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,s=a*a*(3-2*a),t=b*b*(3-2*b);return((lot(i,j,k)*(1-s)+lot(i+1,j,k)*s)*(1-t)+(lot(i,j+1,k)*(1-s)+lot(i+1,j+1,k)*s)*t)*2.3},
    patch=(key,u,v,much)=>{const all=lay(u/1.3,v/1.3,key);return PATCH.map((d,c)=>much*d*(.6*all+.8*lay(u/(1.3-.3*c),v/(1.3-.3*c),key+c+1)-.115*d*much))};
  const WAIT=.4,GAP=.2,BEND=[0,1.6],CLUMP=.45,PROUD=.6;
  const AGREE=[[63,.96],[125,.92],[250,.57],[500,.18],[1000,.04],[2000,0]];
  const curve=(pts,f)=>{if(f<=pts[0][0])return pts[0][1];for(let i=1;i<pts.length;i++)if(f<=pts[i][0]){const [a,u]=pts[i-1],[b,v]=pts[i];return u+(v-u)*Math.log(f/a)/Math.log(b/a)}return pts.at(-1)[1]};
  /* inverse Fourier transform in place, 1024 points: two real signals at once, one in each part */
  const FN=1024,FC=new Float64Array(FN/2),FS=new Float64Array(FN/2),FW=new Float64Array(FN);for(let i=0;i<FN/2;i++){FC[i]=Math.cos(2*Math.PI*i/FN);FS[i]=Math.sin(2*Math.PI*i/FN)}for(let i=0;i<FN;i++)FW[i]=Math.sin(Math.PI*(i+.5)/FN);
  function wave(re,im){for(let i=1,j=0;i<FN;i++){let b=FN>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
    for(let m=2;m<=FN;m<<=1){const h=m>>1,s=FN/m;for(let i=0;i<FN;i+=m)for(let j=0;j<h;j++){const c=FC[j*s],q=FS[j*s],a=i+j,b=a+h,x=re[b]*c-im[b]*q,y=re[b]*q+im[b]*c;re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}}}
  /* the start of an outdoor place: the walls of a yard, the two sides of a street, or the nearest trunks, each a small burst from its own side, before it all runs together */
  function yard(L,R,n,sr,X,Z,r,rnd){const o=r.outdoor,W=Math.min(X,Z),wood=o.kind==='wood',street=o.kind==='street',early=Math.min(n,Math.ceil(sr*(wood?clamp(o.near*.04,.03,.12):street?clamp(W*.008,.025,.12):clamp(Math.sqrt(X*Z)*.005,.025,.14)))),pre=.4*clamp((wood?2*o.near:W/2)/343,.003,.04),l=new Float64Array(early),h=new Float64Array(early),far=early/sr*343;
    const put=(d,e,side,w)=>{if(d>far)return;const t=d/343*sr,to=Math.min(early,Math.ceil(t+w*5));for(let q=Math.ceil(t);q<to;q++){const v=e/w*Math.exp(-(q-t)/w);l[q]+=v*(1-side);h[q]+=v*(1+side)}};
    if(wood){const most=Math.min(40,far/2),r0=Math.min(o.near,most*.8),M=Math.round(clamp(o.N*Math.PI*(most*most-r0*r0),8,240));for(let k=0;k<M;k++){const d=Math.sqrt(r0*r0+(rnd()+1)/2*(most*most-r0*r0));put(2*d,early/M,.65*Math.sin(rnd()*Math.PI),Math.max(18,sr*(.0008+.00004*d)))}}
    else if(street)for(let i=-Math.ceil(far/2/W);i<=far/2/W+1;i++)for(const u of [0,1]){const order=Math.abs(2*i-u);if(!order)continue;const x=2*i*W+(u?-1:1)*W*.59-W*.41;put(Math.max(.5,Math.abs(x)+rnd()*.12*o.rough*W),W/343*sr*Math.pow(1-o.soft,order),Math.sign(x)*.55,Math.max(30,sr*(.002+.0018*order)))}
    else{const a=Math.ceil(far/2/X),b=Math.ceil(far/2/Z);for(let i=-a;i<=a;i++)for(let k=-b;k<=b;k++)for(const u of [0,1])for(const v of [0,1]){const order=Math.abs(2*i-u)+Math.abs(2*k-v);if(!order)continue;const x=2*i*X+(u?-.62:.62)*X-.41*X,z=2*k*Z+(v?-.66:.66)*Z-.37*Z,d=Math.hypot(x,z);put(d,X*Z/(2*Math.PI*343)/d*sr*Math.pow(1-o.soft,order),.6*x/d,Math.max(24,sr*(.0012+.001*order)))}}
    const base=wood?.65:street?.75:.55+.3*o.rough;for(let i=0;i<early;i++){const u=i/sr/pre,m=base*(1-Math.exp(-u*u)),fill=m+(1-m)*(i/early)**2;L[i]*=Math.sqrt(fill+(1-fill)*Math.min(6,l[i]));R[i]*=Math.sqrt(fill+(1-fill)*Math.min(6,h[i]))}}
  /* No two places in a room sound quite alike, not even its late sound: from one chair to the next every third of an octave moves by 1 to 4 dB in 37 real rooms. So a room has four starts, made from four places in it, and every sound is mixed from them by where it is and where you are (Source.spot). After HEAD seconds nobody can tell, and one end does for all */
  const HEAD=.4,SPOTS=[[.41,.37,.62,.66],[.27,.71,.78,.22],[.68,.24,.19,.57],[.52,.81,.36,.14],[.55,.44,.33,.81]];
  /* Echoes traced ahead of time through a detailed model of a room (trace/README.md), by name. A room with `echo: name` uses them for its late sound in place of the made-up ones.
     await PBWorld.echoes('echoes')  reads echoes.json and echoes.bin, once, before any map is loaded */
  const traced=new Map;async function echoes(base){const index=await fetch(base+'.json').then(r=>r.json());if(index.each){for(const [name,o] of Object.entries(index.rooms)){waiting.set(name,{base,index,o});tell(name,o)}return Object.keys(index.rooms)}keepEchoes(index,await fetch(base+'.bin').then(r=>r.arrayBuffer()));return Object.keys(index.rooms)}
  /* A big game has one small file for each room (trace/pack.py --each). World.prepare fetches those a map needs, and the 24 rooms heard last are kept. A room whose file isn't here yet, or can't be had, makes its own sound */
  const waiting=new Map;async function bring(rooms){await Promise.all([...new Set(rooms.map(r=>r.echo))].map(async name=>{const w=name&&waiting.get(name);if(!w)return;const have=traced.get(name);if(have){traced.delete(name);traced.set(name,have);return}
    try{const r=await fetch(w.base+'/'+w.o.file);if(!r.ok)throw Error(r.status);keepEchoes({rate:w.index.rate,packed:w.index.packed,rooms:{[name]:w.o}},await r.arrayBuffer())}catch(e){console.warn('no traced echo for',name,e)}}));for(const name of traced.keys()){if(traced.size<=24)break;if(waiting.has(name)&&!rooms.some(r=>r.echo===name))traced.delete(name)}}
  const tell=(name,o)=>{const p=o.parts.slice(0,4);if(p.every(q=>q[3]))PBSpace.TOLD.set(name,25*p.reduce((s,q)=>s+q[3]**2,0)/p.length)};
  function keepEchoes(index,bytes){for(const [name,o] of Object.entries(index.rooms))tell(name,o),traced.set(name,{rate:index.rate,parts:o.parts.map(([at,n,g,loud])=>index.packed?{n,g,loud,at,bytes:new Uint8Array(bytes)}:{n,g,loud,pcm:new Int16Array(bytes,at,n*2)})})}
  /* a packed part is unpacked when it is wanted, and only the last one is kept */let last=null;const pcm=p=>{if(p.pcm)return p.pcm;if(last?.p!==p){let x;try{x=depack(p.bytes,p.at,p.n)}catch(e){console.warn('a traced echo is damaged',e);x=new Int16Array(p.n*2)}last={p,x}}return last.x};
  /* Packed room files (pb3d/src/pack-echoes.cjs): the same samples, bit for bit, in two fifths of the room. Each is foretold from up to 24 before it, a block at a time, and only what the forecast misses by is written, in as few bits as the last few misses say it needs (Rice coding, as in FLAC). Whole numbers only, so every machine gets the same. A damaged file throws */
  function depack(b,at,frames){const out=new Int16Array(frames*2),size=1<<b[at+3],P=32,A=new Int32Array(size+P),B=new Int32Array(size+P);if(b[at]!==69||b[at+1]!==67||b[at+2]!==4||size<64||size>16384)throw Error('not a packed room');at+=4;let pos=at*8;const end=b.length*8;
    const see=()=>{const i=pos>>3,k=pos&7;return k?(b[i]<<24|b[i+1]<<16|b[i+2]<<8|b[i+3])<<k|b[i+4]>>8-k:b[i]<<24|b[i+1]<<16|b[i+2]<<8|b[i+3]},bits=n=>{if(!n)return 0;const v=see()>>>32-n;pos+=n;if(pos>end)throw Error('cut short');return v},signed=n=>{const v=bits(n);return v>=1<<n-1?v-(1<<n):v},filter=()=>{const n=bits(5),shift=n&&bits(4),w=n&&bits(4)+1,c=new Float64Array(n);for(let i=0;i<n;i++)c[n-1-i]=signed(w);return{c,shift}};
    const run=(x,past,n,{c,shift},e)=>{const N=c.length,half=shift?1<<shift-1:0,part=1/(1<<shift);for(let i=past;i<past+n;i++){const k=e<24?0:Math.max(0,31-Math.clz32(e*1.75/32));const q=Math.min(24,Math.clz32(see()));pos+=q<24?q+1:24;const u=q<24?q*(1<<k)+bits(k):bits(18),a=u+1>>1,o=i-N;let y=half;for(let j=o<0?-o:0;j<N;j++)y+=c[j]*x[o+j];x[i]=Math.floor(y*part)+(u&1?-a:a);const top=(e>>1)+128;e+=(a>top?top:a)-(e>>5)}return e};
    let e=64,f=64;for(let from=0;from<frames;from+=size){const n=Math.min(size,frames-from),mode=bits(2),one=bits(1),F=filter(),G=one?F:filter(),past=Math.min(from,P);for(let i=0;i<past;i++){const l=out[2*(from-past+i)],r=out[2*(from-past+i)+1];A[i]=mode<2?l:mode<3?l-r:l+r>>1;B[i]=mode===0||mode===2?r:l-r}if(bits(1)){e=1<<bits(5);f=1<<bits(5)}e=run(A,past,n,F,e);f=run(B,past,n,G,f);
      for(let i=0;i<n;i++){const u=A[past+i],v=B[past+i],l=mode<2?u:mode<3?u+v:u+(v+1>>1);out[2*(from+i)]=l;out[2*(from+i)+1]=mode===0||mode===2?v:l-v}}
    return out}
  /* one ear of one part, at this machine's own rate */
  const sinc=new Map;function unpack(p,c,rate,sr){const x=new Float32Array(p.n),k=p.g/32767,all=pcm(p);for(let i=0;i<p.n;i++)x[i]=all[2*i+c]*k;if(rate===sr)return x;
    const step=rate/sr,n=Math.floor(p.n/step),y=new Float32Array(n),W=16,F=1024,cut=Math.min(1,1/step);let K=sinc.get(cut);if(!K){K=new Float32Array((F+1)*2*W);for(let f=0;f<=F;f++)for(let j=0;j<2*W;j++){const u=f/F+W-1-j,q=Math.PI*u*cut;K[f*2*W+j]=Math.cos(Math.PI*u/(2*W+1))**2*(Math.abs(q)<1e-6?1:Math.sin(q)/q)*cut}sinc.set(cut,K)}
    for(let i=0;i<n;i++){const at=i*step,m=Math.floor(at),k=Math.round((at-m)*F)*2*W,o=m-W+1;let v=0;for(let j=Math.max(0,-o),e=Math.min(2*W,p.n-o);j<e;j++)v+=x[o+j]*K[k+j];y[i]=v}return y}
  /* the traced sound of one spot, as loud as the engine has worked out that this room should be at this push. Below the pitch where a small room has separate notes, rays know nothing, and the room's own notes stay */
  function* heard(sr,r,T,whole,n,nth){const p=T.parts[nth]||T.parts[0],join=!r.open&&r.V<150?Math.min(300,2000*Math.sqrt(r.tone[3]/r.V)):0,of=r.E[1]+r.tone.join()+sr,fresh=!T.level||T.of!==of,made=fresh||join?make(sr,r,whole,n,nth):null,out=[];if(made)yield;
    for(let c=0;c<2;c++){const y=new Float32Array(n);y.set(unpack(p,c,T.rate,sr).subarray(0,n));out.push(y);if(T.rate!==sr)yield}
    if(fresh){T.level=level(sr,made[0],made[1])/Math.max(1e-9,yield* mean(T,sr,n));T.of=of;yield}
    for(let c=0;c<2;c++){const x=out[c];for(let i=0;i<n;i++)x[i]*=T.level;if(join){const lo=made[c];for(const [d,hi] of [[x,1],[lo,0]])for(let k=0;k<2;k++)split(d,join/sr,hi);for(let i=0;i<n;i++)x[i]+=lo[i]}}return out}
  /* loudness between 300 Hz and 5 kHz */
  function level(sr,...ch){const a=1-Math.exp(-2*Math.PI*5000/sr),b=1-Math.exp(-2*Math.PI*300/sr);let e=0;for(const x of ch){let l=0,q=0;for(let i=0;i<x.length;i++){l+=a*(x[i]-l);q+=b*(l-q);e+=(l-q)**2}}return Math.sqrt(e/ch.length)}
  function* mean(T,sr,n){let e=0;const N=Math.min(4,T.parts.length);for(let i=0;i<N;i++){const p=T.parts[i];if(p.loud&&n/sr>.95*p.n/T.rate){/* written down when the file was made */e+=2*p.loud**2*sr/T.rate;continue}for(let c=0;c<2;c++){e+=level(sr,unpack(p,c,T.rate,sr).subarray(0,n))**2;yield}}return Math.sqrt(e/N/2)}
  function split(x,f,hi){const w=2*Math.PI*f,a=Math.sin(w)/Math.SQRT2,c=Math.cos(w),k=1+a,b=hi?(1+c)/2/k:(1-c)/2/k,b1=hi?-2*b:2*b,a1=-2*c/k,a2=(1-a)/k;let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const v=x[i],y=b*v+b1*x1+b*x2-a1*y1-a2*y2;x2=x1;x1=v;y2=y1;y1=y;x[i]=y}}
  function* ring(ctx,r){const sr=ctx.sampleRate,T=r.echo&&traced.get(r.echo),take=T?(sr,r,n,cut,i)=>heard(sr,r,T,n,cut,i):function*(...a){return make(...a)},secs=Math.min(r.longest??9,Math.max(...r.T)*(r.outdoor?.95:.8)+.05),n=Math.ceil(secs*sr),N=r.dead||r.tank||r.even?1:4,takes=[];let cut=N<2||secs<HEAD*1.35?n:Math.round(HEAD*sr),from=Math.round(cut*.7),late=from/sr;for(let i=0;i<N;i++){takes.push(yield* take(sr,r,n,cut,i));yield}
    let end=null,length=cut*N;if(cut<n){const e=yield* take(sr,r,n,n,4);end=ctx.createBuffer(2,n-from,sr);length+=n-from;for(let c=0;c<2;c++){const x=e[c].subarray(from);for(let i=0;i<cut-from;i++)x[i]*=Math.sin(Math.PI/2*i/(cut-from));end.getChannelData(c).set(x);for(const o of takes)for(let i=from;i<cut;i++)o[c][i]*=Math.cos(Math.PI/2*(i-from)/(cut-from))}}
    /* a game's own faint sounds of a place (extra). They mustn't come and go as you move, so they go where the sound is always heard whole */
    if(r.extra&&!r.tank){const one=takes[0].map((x,c)=>{const y=new Float32Array(n);y.set(x);if(end){const e=end.getChannelData(c);for(let i=0;i<e.length;i++)y[from+i]+=e[i]}return y}),more=r.extra.add(sr,...one);yield;
      if(more){const len=Math.max(n,more[0].length);if(N<2){const w=Math.max(cut,len);for(let c=0;c<2;c++){const y=new Float32Array(w);y.set(takes[0][c]);more[c].forEach((v,i)=>{y[i]+=v});takes[0][c]=y}length=cut=w}else{const b=ctx.createBuffer(2,len,sr);for(let c=0;c<2;c++){const y=b.getChannelData(c);y.set(more[c]);if(end){const e=end.getChannelData(c);for(let i=0;i<e.length;i++)y[from+i]+=e[i]}}end=b;late=0;length=cut*N+len}}}
    const starts=[];for(let k=0;k<N;k+=2){const b=ctx.createBuffer(N>1?4:2,cut,sr);takes.slice(k,k+2).forEach((t,i)=>t.forEach((x,c)=>b.getChannelData(2*i+c).set(x)));starts.push(b)}
    return{starts,end,late,length}}
  function make(sr,r,whole,n,nth){
    const T=r.tone,L=new Float32Array(n),R=new Float32Array(n),spot=SPOTS[nth];
    let seed=2166136261+nth*7919;for(const c of T.map(t=>t.toFixed(4)).join()+r.free)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;const at=Int32Array.of(seed),rnd=()=>((at[0]=Math.imul(1664525,at[0])+1013904223)>>>0)/2147483648-1; /* kept in an array because a browser makes a new object of every large number held any other way, a million times a room */
    const bell=()=>{let u=0;for(let i=0;i<4;i++)u+=rnd();return u*.866}; /* near enough a bell curve, spread 1 */
    const X=r.x[1]-r.x[0],Z=r.z[1]-r.z[0],H=r.high,size=[X,H,Z],shut=!r.open&&!r.dead&&!r.tank,hard=['metal','tile','glass'].includes(r.wall);
    /* what makes this room itself and no other, worked out from its shape: how unevenly each pitch starts to fade, how clumped its echoes are, and how many stand out. Real rooms are never perfectly even, and an even one is heard as a machine */
    const own2=((q)=>()=>{q=(Math.imul(1664525,q)+1013904223)>>>0;return q/2147483648-1})((Math.round(r.V*7)*2654435761^Math.round(r.free*1000)*40503)>>>0);for(let i=0;i<4+nth*23;i++)own2();
    const odd=()=>(own2()+own2()+own2()),char=shut?1:0,all=odd(),first=PBSpace.OCT.map((o,i)=>char*clamp([.3,.3,.4,.5,.5,.8,1,1,1][i]*BEND[0]+BEND[1]*(.5*all+.85*odd()),-3.5,3.5)),clump=char*CLUMP*Math.exp(.35*odd()),proud=char*PROUD*Math.exp(.5*odd());
    const start=(r.real?.8:1.12*Math.exp(Math.min(.5,5*r.free/343/T[4])))*Math.sqrt(r.E[1]*13.8/(T[4]*sr)),lasts=f=>Math.exp(curve(PBSpace.OCT.map((o,i)=>[o,Math.log(T[i])]),f)),loud=f=>start*db(-curve(PBSpace.OCT.map((o,i)=>[o,r.out[i]]),f)),own=T[4];
    const join=shut&&r.V<150?Math.min(300,2000*Math.sqrt(T[3]/r.V)):0; /* Schroeder's limit: below it a room has separate notes */
    /* the wash: noise made a fortieth of a second at a time, every pitch fading at its own rate */
    const half=FN/2,amp=new Float64Array(half),keep=new Float64Array(half),same=new Float64Array(half),rest=new Float64Array(half),re=new Float64Array(FN),im=new Float64Array(FN),hump=new Float64Array(half),sink=new Float64Array(half);
    for(let k=1;k<half;k++){const f=k*sr/FN;amp[k]=loud(f)*Math.sqrt(.5/FN)*(join?1/Math.sqrt(1+(join/f)**8):1);keep[k]=Math.exp(-6.91*(half/sr)*(1/lasts(f)-1/own));hump[k]=curve(PBSpace.OCT.map((o,i)=>[o,first[i]]),f);sink[k]=Math.exp(-(half/sr)/Math.max(.012,.08*lasts(f)));same[k]=curve(AGREE,f);rest[k]=Math.sqrt(1-same[k]**2)}
    for(let at=-half;at<n;at+=half){re.fill(0);im.fill(0);for(let k=1;k<half;k++){let g=amp[k];if(g<1e-9)continue;if(char&&at>=0&&Math.abs(hump[k])>.02){g*=Math.pow(10,hump[k]/20);hump[k]*=sink[k]}const a=bell()*g,c=bell()*g,d=same[k]*a+rest[k]*bell()*g,e=same[k]*c+rest[k]*bell()*g;re[k]=a-e;im[k]=c+d;re[FN-k]=a+e;im[FN-k]=d-c;amp[k]*=keep[k]}
      wave(re,im);for(let i=Math.max(0,-at);i<FN&&at+i<n;i++){L[at+i]+=re[i]*FW[i];R[at+i]+=im[i]*FW[i]}}
    /* how it begins. rough: the share scattered evenly by broken surfaces; the rest comes in with each reflection */
    const pre=WAIT*clamp(r.free/343,.002,.05),early=Math.min(n,Math.ceil(sr*clamp(Math.sqrt(r.V)*.0022,.02,.16)));
    if(shut){const l=new Float64Array(early),h=new Float64Array(early),ear=[X*spot[0],Math.min(1.6,H*.6),Z*spot[1]],src=[X*spot[2],Math.min(1.5,H*.55),Z*spot[3]],far=early/sr*343,N=size.map(d=>Math.ceil(far/(2*d))),share=r.V/(4*Math.PI*343);
      for(let i=-N[0];i<=N[0];i++)for(let j=-N[1];j<=N[1];j++)for(let k=-N[2];k<=N[2];k++)for(let u=0;u<8;u++){const p=[i,j,k].map((m,a)=>2*m*size[a]+((u>>a)&1?-src[a]:src[a])-ear[a]),order=[i,j,k].reduce((o,m,a)=>o+Math.abs(2*m-((u>>a)&1)),0);if(order<3)continue;
        const d=Math.hypot(...p);if(d>far)continue;const t=d/343*sr,e=share/(d*d)*sr,side=p[0]/d,w=Math.max(20,sr*.0009*order),wide=Math.min(early,Math.ceil(t+w*5));
        for(let q=Math.ceil(t);q<wide;q++){const v=e/w*Math.exp(-(q-t)/w);l[q]+=v*(1-.6*side);h[q]+=v*(1+.6*side)}}
      for(let i=0;i<early;i++){const u=i/sr/pre,rough=.75*(1-Math.exp(-u*u)),mix=(i/early)**2,fill=rough+(1-rough)*mix;L[i]*=Math.sqrt(fill+(1-fill)*Math.min(3,l[i]));R[i]*=Math.sqrt(fill+(1-fill)*Math.min(3,h[i]))}}
    else if(r.outdoor)yard(L,R,n,sr,X,Z,r,rnd);
    else for(let i=0;i<early;i++){const on=clamp(i/sr/pre-.5,0,1);L[i]*=on;R[i]*=on}
    const o=r.outdoor,thin=o?.t0?t=>o.t1?1/Math.sqrt((1+t/o.t0)*(1+t/o.t1)):Math.pow(1+t/o.t0,-.25):null;let even=1;if(thin){let u=0;for(let i=0;i<whole;i++){const e=Math.exp(-6.91*i/(own*sr))*thin(i/sr);u+=e*e}even=Math.sqrt(own*sr/13.8155/u)} /* as much sound in all, sooner */
    for(let i=0;i<n;i++){const e=Math.exp(-6.91*i/(own*sr))*Math.min(1,(whole-i)/(.3*whole))*(thin?even*thin(i/sr):1);L[i]*=e;R[i]*=e}
    if(char){let u=0,w=0;const a=1-Math.exp(-2*Math.PI*90/sr),scale=clump/Math.sqrt(a/2)/2*.115*1.4;for(let i=0;i<n;i++){u+=a*(rnd()*1.732-u);w+=a*(u-w);const g=Math.exp(scale*w);L[i]*=g;R[i]*=g}
      /* and the few that stand out: a flat surface somewhere throws one back whole. Fewer and weaker as it goes on: any later than that and a click is heard as two */
      for(let t=.006;t<.16;t+=.0011+.006*(1+rnd())*(1+t*12)){const i=Math.round(t*sr),w=Math.round(sr*(.0004+.0005*(1+rnd()))),g=proud*(1+rnd())*Math.exp(-t/.05),side=rnd();for(let j=-w;j<=w&&i+j<n;j++)if(i+j>0){const v=.5+.5*Math.cos(Math.PI*j/w);L[i+j]*=1+g*v*(1-.7*side);R[i+j]*=1+g*v*(1+.7*side)}}}
    /* a small room's own notes, each as loud as the wash it stands in for. Hard little rooms boom on them */
    if(join){const S=2*(X*Z+X*H+Z*H),edge=4*(X+Z+H),ear=[spot[0],Math.min(.8,1.6/H),spot[1]],src=nth?[spot[2],Math.min(.7,1.1/H),spot[3]]:[.23,Math.min(.7,1.1/H),.81],M=size.map(d=>Math.ceil(join*1.4*2*d/343)),boom=hard?1.5:1,few=Math.ceil(n/8)+4,l=new Float64Array(few),h=new Float64Array(few); /* worked out at an eighth of the rate, then filled in: they are all low */
      for(let i=0;i<=M[0];i++)for(let j=0;j<=M[1];j++)for(let k=0;k<=M[2];k++){const f=343/2*Math.hypot(i/X,j/H,k/Z);if(f<28||f>join*1.4)continue;const many=4*Math.PI*r.V*f*f/343**3+Math.PI*S*f/(2*343**2)+edge/(8*343);
        let shape=1;[i,j,k].forEach((m,a)=>{if(m)shape*=2*Math.cos(Math.PI*m*ear[a])*Math.cos(Math.PI*m*src[a])});
        const a=clamp(shape,-2.2,2.2)*2*loud(f)*boom/Math.sqrt(sr*many)/Math.sqrt(1+(f/join)**8),d=Math.exp(-6.91*8/(lasts(f)*sr)),w=2*Math.PI*f*8/sr,c=2*Math.cos(w)*d,turn=.25*rnd()*f/250;let y1=0,y2=-a*Math.sin(w)/d,z1=a*Math.sin(turn),z2=a*Math.sin(turn-w)/d;
        for(let q=0;q<few;q++){const y=c*y1-d*d*y2,z=c*z1-d*d*z2;l[q]+=y1;h[q]+=z1;y2=y1;y1=y;z2=z1;z1=z}}
      for(const [slow,out] of [[l,L],[h,R]])for(let q=0,i=0;q<few-3;q++){const p=q?slow[q-1]:0,a=slow[q],b=slow[q+1],e=slow[q+2];for(let j=0;j<8&&i<n;j++,i++){const u=j/8;out[i]+=a+.5*u*(b-p+u*(2*p-5*a+4*b-e+u*(3*(a-b)+e-p)))}}}
    /* only where a place asks for it: a clap going back and forth between two hard walls, each pass duller and more blurred than the last. An even repeat is heard as a buzz on every voice and footstep, and the real corridors and stairs we have recordings of show none, so no room gets it by itself */
    const near=Math.min(X,Z),flat=r.flutter||0;
    if(flat){const gap=2*near/343*sr,ks=r.wall==='tile'||r.wall==='metal'?1:.8,grain=new Float64Array(400);for(let j=0;j<400;j++)grain[j]=j?rnd():1.5;
      for(let h=1;h*gap<n-400&&Math.pow(flat,h)>.002;h++){const i=Math.floor(h*gap),long=Math.min(80,5+h*2.5),t=h*gap/sr,gone=20*h*Math.log10(1/flat),dull=o=>PBSpace.OCT[o]/Math.pow(10,Math.max(0,60*t/T[o]-gone)/40),k=1-Math.exp(-2*Math.PI*Math.min(4500,dull(6),dull(7))/sr) /* no pitch outlasts what the room itself allows */,a=.42*ks*Math.pow(flat,h)/Math.sqrt(long*.35)/Math.sqrt(k);let l1=0,l2=0;for(let j=0;j<400;j++){l1+=k*(grain[j]*Math.exp(-j/long)-l1);l2+=k*(l1-l2);const y=a*l2;L[i+j]+=y*(h&1?1:.45);R[i+j]+=y*(h&1?.45:1)}}}
    return[L,R]}
  /* things that answer back with a sound of their own. Each is worked out once, for a clap of 1 at its mouth */
  function reply(ctx,a,push=1){const sr=ctx.sampleRate,pipe=a.kind==='pipe',far=pipe?2*(a.block??a.length??30)/343:2*(a.far??0)/343,secs=pipe?far*3+.35:a.kind==='stairs'?.3:far*2+.1,n=Math.ceil(secs*sr),b=ctx.createBuffer(1,n,sr),d=b.getChannelData(0);
    if(pipe){ /* treble comes back first and the bass trails after it, so a clap returns as a falling whistle */
      const fc=200/(a.wide??.8),back=a.block!=null?.8:.6;for(let e=1;e<4;e++){const T0=far*e,g=Math.pow(back,e-1);let ph=0,end=Math.min(n,Math.floor((T0*1.9+.12)*sr));for(let i=Math.ceil(T0*sr)+1;i<end;i++){const t=i/sr,q=1-(T0/t)**2,f=fc/Math.sqrt(Math.max(1e-9,q));if(f>9000){continue}ph+=2*Math.PI*f/sr;const slope=fc*Math.pow(q,-1.5)*T0*T0/(t*t*t),env=Math.min(1,(end-i)/(.12*sr))*Math.min(1,(9000-f)/2500)*/* the first way to fill the pipe, the one that whistles, gets less and less of the sound the higher it is, because more and more other ways share it */Math.min(1,2.5*fc/f);d[i]+=g*.75*Math.sqrt(slope)/sr*3.6*env*Math.pow(10,-.0306*Math.pow(f/4000,1.83)*343*t/20)*Math.sin(ph)}
        const j=Math.floor(T0*sr);for(let i=0;i<60&&j+i<n;i++)d[j+i]+=g*.02*Math.sin(Math.PI*(i+1)/61)}
      /* How loud: what gets in at the mouth from a metre off comes out of it again to somebody a metre off some 12 dB down (it goes by the size of the mouth), 3 less from an open far end. Pushed, 4 louder. (Up to 2.34 it was as loud as the clap, and came back as a copy of it) */
      const D=a.wide??.8;let e=0;for(const v of d)e+=v*v;const to=db(12-20*Math.log10(D/.7)+(a.block!=null?0:3)-4*Math.min(1,push))/2/Math.sqrt(e+1e-12);for(let i=0;i<n;i++)d[i]*=to}
    else if(a.kind==='stairs'){ /* every step sends back its own little echo, further apart as they climb: a clap comes back as a chirp */
      let t=2*(a.steps0??0)/343+.004;const N=a.steps??70;for(let k=0;k<N;k++){const f=t*sr,i=Math.floor(f),u=f-i,g=.42*Math.sin(Math.PI*(k+1)/(N+1))**.5;for(const [o,w] of [[0,(1-u)],[1,u],[2,-(1-u)*.8],[3,-u*.8]])if(i+o<n)d[i+o]+=g*w;t+=(1.26+.86*k/N)/1000}}
    else{let lp=0;const j=Math.floor(far*sr);let s=9;for(let i=0;i<.05*sr&&j+i<n;i++){s=(Math.imul(1664525,s)+1013904223)>>>0;lp+=.35*((s/2147483648-1)*Math.exp(-i/(.007*sr))-lp);d[j+i]+=lp*.35+(i<3?.3:0)}}
    return b}
  class Answer{constructor(w,a){this.w=w;this.a=a;const c=w.ctx;this.bus=held(c.createGain());this.conv=c.createConvolver();this.conv.normalize=false;this.set({});this.bus.connect(this.conv);this.v=null;this.rest=0}
    set(o){Object.assign(this.a,o);this.conv.buffer=reply(this.w.ctx,this.a,this.w.push)}
    hear(){const w=this.w,a=this.a,r=w.space.route(w.tree,a),g=r&&r.len<(a.reach??25)?(a.g??1)*2/Math.max(1,r.len)*db(r.loss[0]):0;this.at=r;if(g>QUIET*3&&!this.v){this.v=w.voice();this.conv.connect(this.v.lp);w.aim(this.v,r,g,r.loss,.2,true,a.y)}else if(this.v){w.aim(this.v,r,g,r?.loss,.2,false,a.y);this.rest=g>QUIET*2?0:this.rest+1;if(this.rest>60){this.conv.disconnect();w.drop(this.v);this.v=null}}}
    end(){if(this.v)this.w.drop(this.v);setTimeout(()=>{this.bus.disconnect();this.conv.disconnect()},300)}}
  /* wind in a wire or over a bottle: a note made of noise. wire(ctx, 400) loops */
  function wire(ctx,hz=400,secs=6,sharp=40){const sr=ctx.sampleRate,n=Math.floor(secs*sr),b=ctx.createBuffer(1,n,sr),d=b.getChannelData(0);let s=5,y1=0,y2=0,top=0;const w=2*Math.PI*hz/sr,r=1-w/(2*sharp);for(let p=0;p<2;p++)for(let i=0;i<n;i++){s=(Math.imul(1664525,s)+1013904223)>>>0;const y=(s/2147483648-1)+2*r*Math.cos(w)*y1-r*r*y2;y2=y1;y1=y;if(p){d[i]=y;top=Math.max(top,Math.abs(y))}}const f=Math.floor(.3*sr);for(let i=0;i<f;i++)d[i]=d[i]*Math.sqrt(i/f)+d[n-f+i]*Math.sqrt(1-i/f);const o=ctx.createBuffer(1,n-f,sr),q=o.getChannelData(0);for(let i=0;i<n-f;i++)q[i]=d[i]/top*.7;return o}

  /* A room's ring takes some hundredths of a second to work out, and is always the same for the same room, so the last few are kept: starting a place again costs nothing. As many as fit in 32 MB */
  const rings=new Map;let bytes=0;function* wring(ctx,r){let key=null;try{key=ctx.sampleRate+(r.echo&&traced.has(r.echo)?'traced':'')+JSON.stringify(r,(k,v)=>k==='id'||k==='tube'?undefined:v)}catch(e){}let b=key&&rings.get(key);if(b)rings.delete(key);else{b=yield* ring(ctx,r);if(!key)return b;if(rings.has(key))return rings.get(key);bytes+=b.length*8}rings.set(key,b);for(const [k,v] of rings){if(bytes<=32e6||v===b)break;rings.delete(k);bytes-=v.length*8}return b}
  const rung=(ctx,r)=>{const g=wring(ctx,r);for(;;){const v=g.next();if(v.done)return v.value}};

  const plain=w=>{try{return JSON.stringify(w)}catch(e){return NaN}};
  class Room{ /* one room's late sound: all round you when you are in it, out of its doorway when you are not */
    constructor(w,r){this.w=w;this.r=r;const c=w.ctx;this.bus=held(c.createGain());if(r.tank)this.conv=new AudioWorkletNode(c,'world-tank',{outputChannelCount:[2],channelCount:1,channelCountMode:'explicit',processorOptions:{T:r.T,E:r.E[1],size:r.free/343}});else{this.make(rung(c,r))}this.here=held(c.createGain());this.here.gain.value=0;if(r.tank)this.bus.connect(this.conv);this.here.connect(w.late);this.door=null;this.on=false}
    /* a room nobody can hear costs nothing: it is unplugged once it has rung out */
    plug(){if(this.tail){this.tail.starts.forEach((b,i)=>{this.begin[i].buffer=b});if(this.finish)this.finish.buffer=this.tail.end;this.tail=null}}
    /* each start hears two channels, one for each place it was made from, and the end hears the sound itself, later. The buffers are handed over the first time the room is heard: the browser takes a few thousandths of a second over each */
    make(t){const c=this.w.ctx,put=()=>{const v=c.createConvolver();v.normalize=false;v.connect(this.conv);return v},node=n=>held(c.createGain());for(const n of [...this.begin||[],this.finish,this.after,this.player])n?.disconnect();this.player?.port.postMessage(1);this.conv??=node();this.deep??=node();this.buses??=t.starts.map((_,i)=>{if(!i)return this.bus;return node()});
      for(const n of [...this.buses,this.deep])n.disconnect();
      /* one player for all of it, where the browser can (see world-worklet.js) */if(this.w.wasm&&t.starts.length===2){const ch=(b,i)=>[b.getChannelData(i),b.getChannelData(i+1)],v=this.player=new AudioWorkletNode(c,'world-late',{numberOfInputs:3,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit',processorOptions:{wasm:this.w.wasm,parts:[ch(t.starts[0],0),ch(t.starts[0],2),ch(t.starts[1],0),ch(t.starts[1],2),t.end&&ch(t.end,0)],late:Math.round(t.late*c.sampleRate)}});v.connect(this.conv);this.buses.forEach((b,i)=>{if(!i||!this.w.light)b.connect(v,0,i)});this.deep.connect(v,0,2);this.tail=null;return}
      this.tail=t;this.begin=this.buses.map((b,i)=>{const v=put();if(!i||!this.w.light)b.connect(v);return v});this.finish=this.after=null;if(t.end){this.after=held(c.createDelay(1));this.after.delayTime.value=t.late;this.finish=put();this.deep.connect(this.after);this.after.connect(this.finish)}}
    /* a phone that falls behind makes do with two starts */
    pair(on){const b=this.buses?.[1];if(b){b.disconnect();if(on)this.player?b.connect(this.player,0,1):b.connect(this.begin[1])}}
    /* where a sound goes in */
    take(s,at){const c=this.w.ctx;if(!this.buses||this.buses.length<2){s.wait.connect(this.bus);return}s.spot=this.buses.map((b,i)=>{const g=held(c.createGain()),p=held(c.createStereoPanner());p.held.push(p.pan);g.gain.value=g.gain.want=at[2*i];p.pan.value=p.pan.want=at[2*i+1];s.wait.connect(g);g.connect(p);p.connect(b);return[g,p]});s.wait.connect(this.deep)}
    wake(on){if(on===this.on)return;const w=this.w;if(on&&this.tail&&this.r!==w.here){/* one new room a frame, after the one you are in */if(w.fed===w.count)return;w.fed=w.count}this.on=on;if(on){this.plug();this.conv.connect(this.here)}else this.conv.disconnect(this.here)}
    hear(share,spill){const w=this.w;w.glide(this.here.gain,share);const amp=spill?spill.amp*db(spill.loss[0])*(1-share):0;
      if(amp>QUIET*2&&!this.door&&!this.tail){this.door=w.voice();this.conv.connect(this.door.lp)}
      if(this.door)w.aim(this.door,spill,amp,spill?.loss,.9),spill&&this.door.pan.width&&w.glide(this.door.pan.width,clamp(.9*Math.atan(spill.door.w/2/Math.max(.3,spill.len))/1.2,0,.9)) /* close to, an opening is all round one side of you; far off it is a point */,this.quiet=amp>QUIET*2?0:(this.quiet||0)+1;if(this.door&&this.quiet>60){w.drop(this.door);try{this.conv.disconnect(this.door.lp)}catch(e){}this.door=null}}
    end(){const {bus,conv,here}=this;conv.port?.postMessage(1);if(this.door)this.w.drop(this.door);setTimeout(()=>{for(const n of [bus,conv,here,...this.buses||[],...this.begin||[],this.finish,this.after,this.deep,this.player])n?.disconnect();this.player?.port.postMessage(1)},300)}
  }

  /* how loud a sound is where speech is, 500 Hz to 4 kHz, every twentieth of a second. A fifth of it is listened to, so a long one takes a few thousandths of a second, once */
  const HOP=.05,known=new WeakMap(),clipOf=s=>s.clip||s.node.buffer;
  function loudness(b){let v=known.get(b);if(v)return v;const sr=b.sampleRate,d=b.getChannelData(0),h=Math.round(HOP*sr),n=Math.max(1,Math.ceil(d.length/h)),few=Math.round(.01*sr),lead=Math.round(.002*sr),kl=1-Math.exp(-2*Math.PI*4000/sr),kh=1-Math.exp(-2*Math.PI*500/sr),e=new Float32Array(n);let top=0;
    for(let i=0;i<n;i++){let l=0,q=0,u=0,m=0;const a=i*h+Math.max(0,(h-few-lead)>>1),z=Math.min(d.length,a+few+lead);for(let j=a;j<z;j++){l+=kl*(d[j]-l);q+=kh*(l-q);if(j>=a+lead){u+=(l-q)**2;m++}}e[i]=m?u/m:0;top=Math.max(top,e[i])}
    let u=0,m=0;for(const x of e)if(x>top*.02){u+=x;m++}v={e,usual:m?u/m:0,secs:b.duration};known.set(b,v);return v}
  class Source{
    constructor(w,buffer,o){Object.assign(this,{x:0,y:1.2,z:0,g:1,ref:1,wet:1,echo:1,width:0,travel:0,delay:0,loud:0},o);this.w=w;this.ended=false;const c=w.ctx,b=this.node=buffer.connect?buffer:c.createBufferSource();this.level=held(c.createGain());this.level.gain.value=this.g;
      if(b.buffer===null){b.buffer=buffer;b.loop=!!o.loop;b.playbackRate.value=o.rate??1;b.onended=()=>this.end()}this.give=held(c.createGain());b.connect(this.give);
      /* a step on the floor above shakes the whole ceiling, which a recording of the shoe has none of. In five real homes 63 Hz stands 6 dB over 250 Hz and 125 Hz 3 over (realism/UNSCORED.md) */
      if(this.impact&&this.storey){const t=this.thud=slow(held(c.createBiquadFilter()));t.type='lowshelf';t.frequency.value=140;t.gain.value=10*Math.min(1,Math.abs(this.storey));this.give.connect(t);t.connect(this.level)}else this.give.connect(this.level);this.from=c.currentTime+this.delay;this.sends=new Map;this.air=this.through=null;this.age=0;
      this.update(true);if(b.start)b.start(c.currentTime+this.delay,o.offset??(o.loop&&o.anywhere?Math.random()*buffer.duration:0));if(o.fade){this.level.gain.setValueAtTime(0,c.currentTime);this.level.gain.setTargetAtTime(this.g,c.currentTime,o.fade/3)}}
    /* a path of its own that arrives late: along a curved wall, or from a dome */
    extra(m,g,snap){const w=this.w,c=w.ctx;let v=this.extras?.get(m.key);if(!v){if(g*this.g<QUIET)return;v=w.voice();v.hp=slow(held(c.createBiquadFilter()));v.hp.type='highpass';v.hp.frequency.value=m.thin||20;v.d=held(c.createDelay(1));v.d.delayTime.value=m.late||0;this.level.connect(v.hp);v.hp.connect(v.d);v.d.connect(v.lp);if(m.again){v.loop=held(c.createDelay(2));v.loop.delayTime.value=m.again;v.keep=held(c.createGain());v.keep.gain.value=.42;v.d.connect(v.loop);v.loop.connect(v.keep);v.keep.connect(v.loop);v.keep.connect(v.lp)}(this.extras||=new Map).set(m.key,v);v.fresh=true}
      v.used=this.age;w.aim(v,m,g,m.loss,0,v.fresh||snap,this.y);if(!v.fresh)w.set(v.d.delayTime,m.late||0,false);v.fresh=false}
    volume(g,secs=.1){this.g=g;this.level.gain.setTargetAtTime(g,this.w.ctx.currentTime,Math.max(.005,secs/3))}
    ask(n,g){let s=this.asks?.get(n);if(!s){if(g<.03||this.loop&&!this.answered)return;s=held(this.w.ctx.createGain());s.gain.value=g;this.level.connect(s);s.connect(n.bus);(this.asks||=new Map).set(n,s);s.gain.want=g}else this.w.glide(s.gain,g)}
    send(room,g,gap=0){g*=this.w.amounts[this.kind]??1;let s=this.sends.get(room);if(!s){if(g<QUIET)return;s=held(this.w.ctx.createGain());s.wait=held(this.w.ctx.createDelay(.06));s.wait.delayTime.value=gap;s.wait.want=gap;s.gain.value=0;s.lp=slow(held(this.w.ctx.createBiquadFilter()));s.lp.type='lowpass';s.lp.Q.value=-3;s.lp.frequency.value=20000;this.level.connect(s.lp);s.lp.connect(s);s.connect(s.wait);this.w.room(room).take(s,this.spot(room));this.sends.set(room,s);s.fresh=true}if(this.fresh||s.fresh&&this.age<2){s.gain.value=g;s.fresh=false}else this.w.glide(s.gain,g);if(s.spot&&(g>QUIET||this.fresh)){const at=this.spot(room);s.spot.forEach(([a,p],i)=>{this.w.set(a.gain,at[2*i],this.fresh);this.w.set(p.pan,at[2*i+1],this.fresh)})}if(gap||s.wait.want)this.w.set(s.wait.delayTime,gap,this.fresh)}
    /* how much of each of a room's four starts this sound is heard through: a loudness and a side for each pair. It drifts from one to another over most of a metre, as the sound moves, as you do, or as you turn your head */
    spot(r){const e=this.w.ear,me=this.mine?e:this,k=Math.round(r.free*1000),u=[0,3,6].map(i=>1.3*(lay(e.x/.8,e.z/.8,k+i)+lay(me.x/.8,me.z/.8,k+i+1)+lay(1.3*Math.sin(e.h)+9,1.3*Math.cos(e.h),k+i+2)));if(this.w.light)return[1,Math.sin(u[1]),0,0];return[Math.cos(u[0]),Math.sin(u[1]),Math.sin(u[0]),Math.sin(u[2])]}
    /* tell a voice what it sends to each wall, when that has changed: nothing where there is no wall, and the most to the wall it faces */
    bounce(v,q){const w=this.w;if(!v?.pan.sides)return;if(!w.sides){if(v.sent){v.pan.sides(Array(18).fill(1));v.sent=v.where=null}return}
      const e=w.ear,f=q===this?this.face():null,k=[e.x,e.z,q.x,q.z,f??9].map(n=>n.toFixed(1)).join()+w.space.version;if(k===v.where)return;v.where=k;
      const b=w.space.bounce(w.sides,e,q),o=[],me=f==null?null:mouth(e.x-q.x,(e.y??EAR)-(q.y??EAR),e.z-q.z,f);
      for(let i=0;i<6;i++){const g=b[i]??1;let t=null;if(me&&g){const s=w.sides[i],p={x:e.x,y:e.y??EAR,z:e.z};if(s)p[s.ax]=2*s.at-e[s.ax];else p.y=i===4?2*w.here.high-p.y:-p.y;t=mouth(p.x-q.x,p.y-(q.y??EAR),p.z-q.z,f)}const r=w.here,much=r.uneven??1,s=w.sides[i];let h=null;if(g&&much&&!(q===w.ear&&i<4)){const key=i*7+Math.round(r.x[0]*31+r.z[0]*57+r.free*101),ya=e.y??EAR,yb=q.y??EAR;
          if(s){const o=s.ax==='x'?'z':'x',a=Math.abs(s.at-e[s.ax]),b=Math.abs(s.at-q[s.ax]),u=a/(a+b+1e-6);h=patch(key,e[o]+(q[o]-e[o])*u,ya+(yb-ya)*u,much)}else{const a=i===4?r.high-ya:ya,b=i===4?r.high-yb:yb,u=clamp(a/(a+b+1e-6),0,1);h=patch(key,e.x+(q.x-e.x)*u,e.z+(q.z-e.z)*u,much)}}
        for(let c=0;c<3;c++)o.push(+(g*db((t?clamp(t[c]-me[c],-20,20):0)+(h?h[c]:0))).toFixed(2))}
      const s=o.join();if(s!==v.sent){v.sent=s;v.pan.sides(o)}}
    /* which way it faces: a heading, or 'follow' for wherever the thing it follows is facing */
    face(){return this.facing==='follow'?this.follow?.facing??null:this.facing??null}
    /* how long the room waits before answering something this far off */
    gap(r,far){return r.open||r.dead||r.tank?0:GAP*clamp(r.free/343,.002,.05)*Math.max(0,1-far/r.free)}
    update(snap){if(this.ended)return;const w=this.w,f=this.follow;if(f){this.x=f.x;this.z=f.z}this.fresh=snap;this.age++;if(this.thud)w.glide(this.thud.gain,10*Math.min(1,Math.abs(this.storey||0)));
      if(this.mine){const p=this.mine;if(!this.air){this.air=w.voice();this.level.connect(this.air.lp)}const n=this.air;w.set(n.pan.positionX,p.x,snap);w.set(n.pan.positionY,p.y,snap);w.set(n.pan.positionZ,p.z,snap);w.set(n.g.gain,1/Math.max(.5,Math.hypot(p.x,p.y,p.z)),snap);w.set(n.pan.echo,this.echo*w.sill,snap);this.bounce(n,w.ear);this.send(w.here,this.wet*(1+.7*w.push),this.gap(w.here,0)); /* you hear a room best by what it does to you */ for(const r of this.sends.keys())if(r!==w.here)this.send(r,0);for(const n of w.answers.values())this.ask(n,n.at?db(n.at.loss[1])/Math.max(1,n.at.len):0);return}
      let a=w.space.arrive(w.tree,this);if(this.guide)a=w.space.lead(w.tree,this,a);this.now=a;this.home=a.home;const loss=a.air&&[...a.air.loss];
      /* a voice turned away is quieter and duller, and more so when pushed. Not round a corner: there it is the corner they face, or not */
      const turned=loss?this.face():null;if(turned!=null){const to=a.air.corner&&!a.air.seen?a.air.corner:w.ear,m=mouth(to.x-this.x,(to===w.ear?w.ear.y??EAR:this.y)-this.y,to.z-this.z,turned);for(let i=0;i<3;i++)loss[i]+=Math.max(0,m[i])*(1+[0,.2,.3][i]*w.push)*(this.turned??1)}
      if(loss&&this.plain){loss[0]*=.7;loss[2]=Math.min(loss[2],loss[0]+15)}
      const near=len=>this.ref/Math.max(.45,this.ref*.35,len),still=hum(this.hum,w.ear),ga=a.air?near(a.air.gain??a.air.len)*db(loss[0])*still:0,gt=a.wall?near(a.wall.len)*db(a.wall.loss[0]):0;this.heard=Math.max(ga,gt)*this.g;this.plainly=Math.max(loss?ga*db(loss[1]-loss[0]):0,gt?gt*db(a.wall.loss[1]-a.wall.loss[0]):0);
      this.air=this.way(this.air,a.air,ga,loss,(a.dull?this.echo*.3:this.echo)*(1-.3*Math.min(1,w.push))/* the ring is held under life when pushed, so the first echoes are too */,snap);if(this.air&&a.air)this.bounce(this.air,a.home===a.here&&a.air.seen?this:a.air);this.through=this.way(this.through,a.wall,gt>ga*.3?gt:0,a.wall?.loss,.12,snap&&!this.air);
      for(const m of a.more)this.extra(m,near(m.gain)*db(m.loss[0]),snap);if(this.extras)for(const [k,v] of this.extras)if(v.used!==this.age){w.glide(v.g.gain,0);if(this.age-v.used>40){this.extras.delete(k);this.level.disconnect(v.hp);w.drop(v)}}
      for(const n of w.answers.values())this.ask(n,n.v?1/Math.max(1,Math.hypot(this.x-n.a.x,this.z-n.a.z))*(a.home===w.space.at(n.a.x,n.a.z)?1:a.into*db(Math.max(0,a.air?.loss[1]||0)))*this.ref:0);
      const wet=this.wet*this.ref*a.far*still*db(26*Math.abs((this.under||0)-(w.ear.under||0)));const out=a.home===a.here||w.shares.get(a.home)>0||w.spill(a.home);this.send(a.home,out?wet:0,a.home===a.here?this.gap(a.home,a.air?.len||0):0);/* what gets into a room comes through the doorway in every direction, so in life it doesn't matter that you are round the corner from it: only a shut door does. Pushed, the corner takes its share, to keep near and far apart, but never more than 16 dB: a voice two rooms off still sets this one murmuring */
      const k=Math.min(1,w.push),lost=loss&&loss.map((l,i)=>{const d=a.air.doors.reduce((u,o)=>u+o.loss[i],0);return d+PBSpace.round(l-d)*k}),more=lost?wet*db(Math.max(0,Math.min(lost[0],lost[1]))):0,side=new Set([a.here,a.home]);
      const ring=(r,I)=>{this.send(r,more*I);const f=this.sends.get(r)?.lp;if(f)w.set(f.frequency,cutoff(lost),snap)};if(a.home!==a.here)ring(a.here,a.into);
      /* standing in a doorway you hear the room on the other side too, so it has to be ringing already */
      for(const [r,d] of w.beside)if(!side.has(r)){side.add(r);ring(r,a.rung.get(r)??w.space.leak(a.home===a.here?1:a.into,a.here,d,a.air?a.air.len:99))} /* the room rings with what got through the door, not with what was said */
      const back=this.sends.get(a.home)?.lp;if(back)w.set(back.frequency,a.dull?cutoff(a.dull):a.fade?cutoff(a.fade):20000,snap);for(const r of this.sends.keys())if(!side.has(r))this.send(r,0)}
    way(v,at,g,loss,echo,snap){const w=this.w,on=g*this.g>QUIET*(v?.6:1)&&!this.cull;if(on&&!v){v=w.voice();v.g.gain.value=snap?g:0;this.level.connect(v.lp);v.new=true}if(!v)return null;if(!on){v.idle=(v.idle||0)+1;w.glide(v.g.gain,0);if(v.idle>30){this.level.disconnect(v.lp);w.drop(v);return null}return v}
      v.idle=0;const s=v.new;v.new=false;w.aim(v,at,g,loss,echo,s,at.y??this.y,snap);if(s){v.pan.width.value=this.width;v.pan.travel.value=this.travel}return v}
    stop(fade=.05){if(this.ended||this.going)return;this.going=true;const t=this.w.ctx.currentTime;this.level.gain.cancelScheduledValues(t);this.level.gain.setTargetAtTime(0,t,Math.max(.003,fade/4));if(this.node.stop)this.node.stop(t+Math.max(.02,fade*1.4));else setTimeout(()=>this.end(),fade*1500)}
    end(){if(this.ended)return;this.ended=true;this.w.sources.delete(this);for(const v of [this.air,this.through,...(this.extras?.values()||[])])if(v){if(v.loop)setTimeout(()=>{for(const n of [v.hp,v.d,v.loop,v.keep])n.disconnect()},1500);this.w.drop(v,v.loop?1500:0)}for(const s of this.asks?.values()||[])s.disconnect();for(const s of this.sends.values())try{s.disconnect();setTimeout(()=>{s.wait.disconnect();s.spot?.forEach(l=>l.forEach(n=>n.disconnect()))},100)}catch(e){}try{this.level.disconnect();this.thud?.disconnect();this.give.disconnect();this.node.disconnect()}catch(e){}this.onend?.()}
  }

  /* A tongue click. skill 1 is a blind expert's, three thousandths of a second long and strongest near 3.5 kHz (Thaler 2017, expert 1); 0 is a beginner's, longer, lower and 10 dB quieter (Thaler and Castillo-Serrano 2016) */
  const tongues=new WeakMap();
  function tongue(ctx,skill=1){skill=clamp(skill,0,1);const key=Math.round(skill*20);let m=tongues.get(ctx);if(!m)tongues.set(ctx,m=new Map);if(m.has(key))return m.get(key);const sr=ctx.sampleRate,u=1-skill,n=Math.ceil(.02*sr),b=ctx.createBuffer(1,n,sr),d=b.getChannelData(0),down=Math.pow(1807/3505,u),fall=1570*Math.pow(560/1570,u);let top=0;
    [[3540,6.58,1.59],[5300,2.68,1.60],[6930,2.49,1.65],[9970,.868,1.72],[11880,1,1.39]].forEach(([f,g,p],i)=>{for(let j=0;j<n;j++)d[j]+=g*Math.cos(2*Math.PI*f*down*j/sr+p)*Math.exp(-(i?1570:fall)*j/sr)});
    for(let j=0;j<n;j++){d[j]*=Math.min(1,(j+1)/4)*Math.min(1,(n-j)/60);top=Math.max(top,Math.abs(d[j]))}for(let j=0;j<n;j++)d[j]*=.8*db(10*u)/top;m.set(key,b);return b}
  /* A wall doesn't hand a click back as it was. Rough and never quite flat, it spreads it over a few thousandths of a second, so the answer changes the click you hear instead of repeating it. Three of them, so that two walls are never the same. Warmer than the click, as the top scatters away */
  const spreads=new WeakMap();
  function spreadOut(ctx,b,i){let l=spreads.get(b);if(!l)spreads.set(b,l=[]);if(l[i])return l[i];const sr=b.sampleRate,x=b.getChannelData(0),K=Math.round(.012*sr),n=x.length+K,o=ctx.createBuffer(1,n,sr),y=o.getChannelData(0),h=new Float32Array(K);let s=17+i*71,low=0,deep=0,a=0,z=0;for(let j=0;j<K;j++){s=(Math.imul(1664525,s)+1013904223)>>>0;h[j]=(s/2147483648-1)*Math.exp(-j/(.0028*sr))*Math.min(1,j/(.0008*sr))}h[0]=.8;
    for(let j=0;j<x.length;j++)if(x[j])for(let k=0;k<K;k++)y[j+k]+=x[j]*h[k];const c=1-Math.exp(-2*Math.PI*800/sr);for(let j=0;j<n;j++){low+=c*(y[j]-low);deep+=c*(low-deep);y[j]=y[j]*.5+deep*6;z+=y[j]*y[j]}for(const v of x)a+=v*v;const g=Math.sqrt(a/(z||1));for(let j=0;j<n;j++)y[j]*=g;return l[i]=o}
  /* how loud an answer may be next to the click, both by their loudest thousandth of a second, before the ear pulls them apart into two clicks: decibels, by how late it is. From studies of when an echo is first heard as one */
  const FUSE=[[6,-3],[9,-7],[12,-11],[15,-14],[20,-20],[30,-25],[40,-30],[60,-36]],fused=t=>{t*=1000;if(t<=6)return .708;for(let i=1;i<8;i++)if(t<=FUSE[i][0]){const [a,u]=FUSE[i-1],[b,v]=FUSE[i];return db(-(u+(v-u)*(t-a)/(b-a)))}return .0158},
    sharp=b=>{const x=b.getChannelData(0),n=Math.round(b.sampleRate/1000);let e=0,m=0;for(let i=0;i<x.length;i++){e+=x[i]**2-(i>=n?x[i-n]**2:0);m=Math.max(m,e)}return Math.sqrt(m)};
  /* how a click is thrown: even within 30 degrees of straight ahead, some 6 dB down at the side, 15 behind */
  const thrown=(x,z,h)=>{const d=Math.hypot(x,z);if(d<.05)return 0;const t=Math.acos(clamp((x*Math.sin(h)-z*Math.cos(h))/d,-1,1))*180/Math.PI;return t<30?0:t<90?(t-30)/10:6+(t-90)/10};
  class World{
    constructor(ctx,{out=ctx.destination,flat=out,bank,push=1,wasm}={}){this.ctx=ctx;this.wasm=wasm;this.amounts={};this.dest=out;this.flat=flat;this.bank=bank;this.push=push;this.out=held(ctx.createGain());this.out.connect(out);this.late=slow(held(ctx.createBiquadFilter()));this.late.type='lowpass';this.late.frequency.value=20000;this.late.Q.value=-3;this.swell=[0,1].map(()=>{const f=slow(held(ctx.createBiquadFilter()));f.type='lowshelf';f.frequency.value=20;f.gain.value=0;return f});this.late.connect(this.swell[0]);this.swell[0].connect(this.swell[1]);this.swell[1].connect(this.out);this.answers=new Map;this.sources=new Set;this.rooms=new Map;this.moving=new Map;this.voices=0;this.ear={x:0,z:0,h:0,y:EAR};this.space=new Space({},push);this.turn=0;this.spills=new Map;this.shares=new Map;this.beside=new Map;this.sill=1;this.said=new Set}
    /* go somewhere. Rooms are worked out now, so nothing is slow later */
    load(world){for(const s of [...this.sources])s.stop(.15);for(const r of this.rooms.values())r.end();for(const a of this.answers.values())a.end();this.answers.clear();this.rooms.clear();this.moving.clear();const n=this.next;this.next=null;/* the very same map, with nothing changed since */this.space=n?.world===world&&n.push===this.push&&n.as===plain(world)?n.space:new Space(world,this.push);for(const r of this.space.rooms)this.room(r);for(const a of this.space.answers)this.answers.set(a.id,new Answer(this,a));if(world.listener)this.listener(world.listener.x,world.listener.z,world.listener.h??0);return this}
    /* how a room is heard from here, worked out once a frame. nothing if it is too faint to matter */
    spill(r){if(r===this.here)return null;let v=this.spills.get(r);if(v===undefined){v=this.space.spill(this.tree,r);if(v&&v.score*Math.sqrt(r.E[1])<QUIET*2)v=null;this.spills.set(r,v)}return v}
    /* Do the heavy work for a place before it is needed, a room at a time with a breath between, while the player is still in the last one or on a loading screen. `load` with the same world then takes no time. No need to wait for it: whatever isn't ready is worked out in `load` as usual */
    async prepare(world,{rain=this.weather?.hard??0}={}){const s=new Space(world,this.push),rest=()=>new Promise(r=>setTimeout(r,0));await bring(s.rooms);for(const r of s.rooms)if(!r.tank)for(const _ of wring(this.ctx,r))await rest();await rest();s.walk();
      /* a listener put down here and there works out ahead what bends round what, a bit at a time */const at=[...s.doors.filter(d=>!d.bare).map(d=>d.at),...(s.cover||s.rooms).map(r=>({x:(r.x[0]+r.x[1])/2,z:(r.z[0]+r.z[1])/2}))];for(const p of at.slice(0,40)){await rest();s.from({x:p.x,z:p.z,y:EAR})}
      if(rain&&globalThis.PBRain?.ready)await PBRain.ready(this.ctx,s,rain,rest);
      this.next={world,push:this.push,space:s,as:plain(world)}}
    /* how much of a room all sounds of one kind get (`kind` in play). It glides there, so it can change while they play */
    amount(kind,g){this.amounts[kind]=g}
    room(r){let v=this.rooms.get(r);if(!v)this.rooms.set(r,v=new Room(this,r));return v}
    /* 0 as in life, 1 clearly more than life, 2 extreme. Everything follows, guards included */
    setPush(v){this.push=v;this.space.set(v);for(const [r,o] of this.rooms)if(!r.tank){const on=!o.tail;o.make(rung(this.ctx,r));if(on)o.plug()}this.listener(this.ear.x,this.ear.z,this.ear.h)}
    listener(x,z,h=this.ear.h){const e=this.ear,first=!this.tree;e.x=x;e.z=z;e.h=h;
      /* the ways round corners are worked out afresh every 6 cm of walking, not every frame: it is the dearest sum there is, and they hardly change in less. What is in plain sight always uses where you are now, and once you have stood still for a few frames so does the rest */
      const b=this.built;if(this.stood?.x!==x||this.stood.z!==z)this.stood={x,z,turn:this.turn};const still=b&&(b.x!==x||b.z!==z)&&this.turn-this.stood.turn>4;if(b&&!still&&b.v===this.space.version&&b.space===this.space&&Math.hypot(b.x-x,b.z-z)<.06&&b.y===e.y&&b.under===(e.under||0)&&this.space.at(x,z)===b.tree.room){if(this.tree.start.x!==x||this.tree.start.z!==z)this.tree={...b.tree,start:{...b.tree.start,x,z},moved:b.tree.start,walk:undefined}}else{this.tree=this.space.from(e);this.built={x,z,y:e.y,under:e.under||0,v:this.space.version,space:this.space,tree:this.tree}}if(this.here!==this.tree.room||this.tree!==this.was){this.spills.clear();this.was=this.tree}this.here=this.tree.room;if(first||e.h!==this.faced){this.faced=h;this.face(h)}return this.here}
    /* the three places that speak to pb3d itself, so another panner can stand in for it */
    face(h){PB3D.heading(this.ctx,h)}
    walls(o){PB3D.walls(this.ctx,o)}
    near(){return true}
    glide(p,v){this.set(p,v,false)}
    set(p,v,snap){if(!snap&&p.want!==undefined&&Math.abs(p.want-v)<=Math.abs(v)*.004+1e-5)return;const t=this.ctx.currentTime;if(snap||p.want===undefined){p.cancelScheduledValues(t);p.setValueAtTime(v,t)}else p.setTargetAtTime(v,t,.028);p.want=v}
    voice(to=this.out){const c=this.ctx,lp=slow(held(c.createBiquadFilter())),mid=slow(held(c.createBiquadFilter())),g=held(c.createGain()),pan=PB3D.create(c);mid.type='highshelf';mid.frequency.value=600;if(!pan)throw new Error('Load the 3D sound first');lp.type='lowpass';lp.Q.value=-3;lp.frequency.value=20000;lp.connect(mid);mid.connect(g);g.connect(pan.input);pan.connect(to);this.voices++;return{lp,mid,g,pan}}
    drop(v,wait=0){this.voices--;if(wait)setTimeout(()=>v.pan.disconnect(),wait);else v.pan.disconnect();setTimeout(()=>{v.lp.disconnect();v.mid?.disconnect();v.g.disconnect()},wait+260)}
    /* Everything glides to where it should be, so nothing clicks, and a glide always runs a little late: 36 thousandths of a second, which is half a metre for a fast ball. So a thing on the move is aimed at where it is about to be, and is heard where it is */
    lead(v,X,Z,first){const dt=this.dt,o=v.was;v.was={X,Z,x:0,z:0,n:this.count};if(first||!o||o.n!==this.count-1)return[X,Z];const w=v.was;w.x=(X-o.X)/dt;w.z=(Z-o.Z)/dt;const sp=Math.hypot(w.x,w.z);if(sp>50){w.x=w.z=0;return[X,Z]}
      const same=o.x*w.x+o.z*w.z>0,k=(.028+dt/2)*clamp((sp-.8)/1.5,0,1),x=same?(o.x+w.x)/2:w.x,z=same?(o.z+w.z)/2:w.z;return[X+x*k,Z+z*k]}
    aim(v,at,g,loss,echo,first,y=1.6){if(!at)return this.glide(v.g.gain,0);const e=this.ear,dx=at.x-e.x,dz=at.z-e.z,c=Math.cos(e.h),s=Math.sin(e.h),P=v.pan;let X=c*dx+s*dz,Z=-s*dx+c*dz;if(e.under){const d=Math.hypot(X,Z)||1,k=1-.8*e.under;X*=k;Z=Z*k-Math.sqrt(1-k*k)*d}/* under water both ears hear nearly the same */if(at.seen!==false)[X,Z]=this.lead(v,X,Z,first);this.set(P.positionX,X,first);this.set(P.positionZ,Z,first);this.set(P.positionY,y-e.y,first);this.set(v.g.gain,g,false);this.set(v.mid.gain,middle(loss),first);this.set(v.lp.frequency,above(loss),first);this.set(P.echo,echo*this.sill,first)}
    buffer(b){if(typeof b!=='string')return b;const v=this.bank?.(b);if(!v)throw new Error('No sound called '+b);return v}
    /* the one way to make a sound in the world */
    play(sound,o={}){if(o.flat)return this.outside(sound,o);if(!this.tree)throw new Error('Call load and listener before play');const s=new Source(this,this.buffer(sound),o);this.sources.add(s);return s}
    /* put the player's head under water, or bring it up. A sound with under:1 is down there too */
    dive(v,secs=.15){this.ear.under=v;this.space.version++;this.late.frequency.setTargetAtTime(v?20000*Math.pow(.02,v):20000,this.ctx.currentTime,secs/3)}
    /* how far sound carries over open ground or water: 1 a still cold night, 0 ordinary, -1 a hot day */
    carry(room,v){this.space.byId[room].carry=v}
    /* change something that answers: a pipe blocked at 12 metres, world.answer('culvert', {block: 12}) */
    answer(id,o){this.answers.get(id).set(o)}
    /* A click, and what comes back. One answer from each surface in plain view, from where it really is.
       You hear one click, changed by what is around it, and not a click and then another: each answer is spread out, comes at its real time and stays under the click. easy: 0 as in life, 1 as clear as it gets without falling apart into an echo. Each part can be set by itself, never which way they come from */
    click(o={}){if(!this.tree)throw new Error('Call load and listener before click');const c=this.ctx,e=this.ear,easy=clamp(o.easy??1,0,1),mine=o.x===undefined&&!o.follow,q=mine?e:{x:o.follow?.x??o.x,z:o.follow?.z??o.z},{stretch=1,lift=(mine?14:4)*easy,self=3*easy,dip=0,ring=1+1.5*easy,most=6,skill=mine?0:1,g:asked=1,sound,easy:_,...rest}=o;
      const b=sound?this.buffer(sound):tongue(c,skill),face=mine?e.h:rest.facing==='follow'?o.follow?.facing:rest.facing,sees=mine||this.space.see({x:e.x,z:e.z},q),direct=mine?0:Math.hypot(q.x-e.x,q.z-e.z),/* beside your ear it would go far over full level, so in the last two metres, further for a loud one, it grows half as fast. What the walls send back goes with it */g=asked*(mine?1:Math.min(1,Math.sqrt(Math.max(.3,direct)/(2.8*asked*(o.ref??1)+1e-6)))),L=this.here.dead||!sees?[]:this.space.clicked(e,mine?e:q,easy);
      const s=mine?this.mine(b,{echo:0,wet:.35*ring/db(self),...rest,g:g*db(self)}):this.play(b,{ref:1,/* somebody else's click has to be louder than what the walls send back, even when they face away: it is what you follow */turned:1-easy,...rest,/* and stand clear of the room's ring, or the first strong thing in the ring sounds like a second click */wet:(rest.wet??1)*Math.pow(1+direct/4,-.6*easy),g,/* out of sight there are no answers of its own, only the first echo off each wall. In a big room those come late and one by one, and on a dry click each would be a second one */echo:L.length?0:1-.75*easy});
      const out=[];let last=0,loudest=0;for(const a of L){const at=thrown(a.x-q.x,a.z-q.z,face??0),to=mine&&at>0&&at<=6?at*(1-easy):mine?at:at*(1-easy),/* a wall beside you is hardest to hear, and matters as much as one ahead, so it is brought up to it */late=(a.len-direct)/343*stretch,up=lift*clamp(1.6-late/.02,0,1),amp=g*(mine?.4:o.ref??1)*db(a.loss[0]-up/* the ones that come late enough to stand apart are left as they are in life */+(face==null||a.y>3?0:to))/Math.hypot(1.5,a.len)/* in life your own click is some 20 dB louder at your ears than the answer of a wall in reach */,plain=amp*db(Math.max(a.loss[1],a.loss[2]*.5+a.loss[1]*.5)-a.loss[0]);loudest=Math.max(loudest,plain);if(out.length>=most||plain<QUIET*2||plain<loudest*.03)continue;
        const wait=Math.min(1.5,(a.len-direct)/343*stretch);last=Math.max(last,wait);out.push({...a,wait,g:amp,plain,lift:up+(face==null||a.y>3?0:at-to)})}
      if(!out.length)return{sound:s,answers:[]};
      /* What comes later has to be quieter, or it is heard as a second click. Answers that arrive together count as one. Never less than in life, but for somebody else's click: a late one of theirs would be a second click, and it is the first that the player follows */
      const own=g*(mine?1.41*db(self):(o.ref??1)/Math.max(.5,direct)*(face==null?1:db((1-easy)*thrown(e.x-q.x,e.z-q.z,face)))),peak=b.duration<.5?sharp(spreadOut(c,b,0))/sharp(b):1,beside=a=>{const d=Math.hypot(a.x-e.x,a.z-e.z)||1;return 1+.4*Math.abs(((a.x-e.x)*Math.cos(e.h)+(a.z-e.z)*Math.sin(e.h))/d)}/* the ear on its own side gets more of it */;
      for(const a of out)a.most=Math.max(beside(a)*a.plain,out.reduce((u,o)=>u+(Math.abs(o.wait-a.wait)<.002?o.plain:0),0));
      for(const a of out){const f=fused(a.wait)*own/peak/a.most,k=Math.min(1,mine?Math.max(f,db(a.lift+self)):Math.pow(f,easy));a.g*=k;a.plain*=k;delete a.most;delete a.lift}
      /* and in a small room, where they add up, all together must stay under the click */
      {const all=Math.sqrt(out.reduce((u,a)=>u+a.plain**2,0)),top=own*(mine?.65:.5),k=all>top?Math.pow(top/all,easy):1;for(const a of out){a.g*=k;a.plain*=k}}
      const at=c.currentTime+(o.delay||0),N=[0,1,2].slice(0,out.length).map(i=>{const n=c.createBufferSource();n.buffer=b.duration<.5?spreadOut(c,b,i):b;return n});const V=out.map((a,i)=>{const n=N[i%3];const v=this.voice(this.clean()),d=held(c.createDelay(1.6));d.delayTime.value=a.wait;v.d=d;n.connect(d);d.connect(v.lp);v.g.gain.value=a.g;v.g.gain.want=a.g;this.aim(v,{x:a.x,z:a.z,seen:false},a.g,a.loss,0,true,a.y);v.pan.width.value=0;return v});
      for(const n of N)n.start(at);const over=Math.max(.02,at-c.currentTime+last+b.duration+.15);setTimeout(()=>{for(const v of V){v.d.disconnect();this.drop(v)}for(const n of N)n.disconnect()},over*1000);
      if(dip){const f=this.bell.gain,t=at+(mine?.004:direct/343);f.cancelScheduledValues(c.currentTime);f.setTargetAtTime(-dip,t,.004);f.setTargetAtTime(0,at+last+.03,.06)}
      return{sound:s,answers:out}}
    /* the answers go round the dip that makes room for them */
    clean(){if(!this.plain){const c=this.ctx;this.plain=held(c.createGain());this.plain.connect(this.dest);const f=this.bell=held(c.createBiquadFilter());f.type='peaking';f.frequency.value=4200;f.Q.value=.6;f.gain.value=0;this.out.disconnect(this.dest);this.out.connect(f);f.connect(this.dest)}return this.plain}
    /* sounds the player's own body makes. x right, y up from the ears, z behind */
    mine(sound,{x=0,y=-.2,z=-.12,...o}={}){return this.play(sound,{...o,mine:{x,y,z},follow:this.ear})}
    step(side,sound,o={}){return this.mine(sound,{x:side*.13,y:-1.55,z:-.1,...o,g:(o.g??1)*1.5})}
    /* only for what is outside the world: music, a narrator, menus, something in the player's own ear */
    outside(sound,{clear,g=1,loop,rate=1,delay=0,onend}={}){const c=this.ctx,b=c.createBufferSource(),v=held(c.createGain());b.buffer=this.buffer(sound);b.loop=!!loop;b.playbackRate.value=rate;v.gain.value=g;b.connect(v);v.connect(this.flat);const s={ended:false,node:b,volume:(g,secs=.1)=>v.gain.setTargetAtTime(g,c.currentTime,secs/3),stop:(f=.05)=>{const t=c.currentTime;v.gain.setTargetAtTime(0,t,f/4);b.stop(t+f*1.4)}};b.onended=()=>{s.ended=true;this.said.delete(s);v.disconnect();onend?.()};b.start(c.currentTime+delay);if(clear){Object.assign(s,{clear,g,plainly:1,from:c.currentTime+delay});this.said.add(s)}return s}
    door(id,open,secs=.6){const d=this.space.doors.find(d=>d.id===id);if(!d)throw new Error('No door called '+id);this.moving.set(id,{d,to:open,rate:(open-d.open)/Math.max(.01,secs)});return d}
    at(x=this.ear.x,z=this.ear.z){return this.space.at(x,z)}
    ground(x=this.ear.x,z=this.ear.z){return this.space.ground(x,z)}
    clear(x,z,body){return this.space.clear(x,z,body)}
    /* how it is between two points: d metres round, x/z where it seems to come from, occ 0 clear to 1 all but gone, shut 0 to 1 */
    path(q,p=this.ear){const t=this.space.from(p),r=this.space.route(t,q);if(!r)return{d:Infinity,x:q.x,z:q.z,occ:1,shut:1};const c=r.corner||q;return{d:r.len,x:c.x,z:c.z,occ:clamp(r.loss[1]/30,0,1),shut:r.last?1-r.last.open:0,seen:r.seen}}
    /* can someone at this point hear it? loud: metres at which it can only just be heard in the open. Anything playing with masks:true covers for it, as it sounds from there */
    hears(p,{from,loud=5,rooms=.5}){const up=p.storey,t=this.space.from(p),v=up?{...this.space.level(this.space.from({...from,tree:null}),{x:p.x,z:p.z,storey:up,impact:from.impact},rooms),from:{x:from.x,z:from.z}}:this.space.level(t,from,rooms); /* sound goes up as well as it comes down, so somebody upstairs is asked about the other way round */let n=0;for(const s of this.sources)if(s.masks&&!s.going){const l=(s.loud||s.g*20)*hum(s.hum,p);n+=this.space.level(t,s,.9).e*l*l}n+=this.weather?.covers(p)||0;
      const level=10*Math.log10(v.e*loud*loud+1e-9),noise=10*Math.log10(1+n);return{level,noise,heard:level>noise,from:v.from}}
    /* if the phone can't keep up, the audio clock falls behind the real one. Then the second echoes go and fewer sounds play at once */
    keepUp(){const c=this.ctx;if(this.light||!c.resume||c.startRendering)return;const t=performance.now()/1000,a=c.currentTime,m=this.clock;if(!m||c.state!=='running'||t-m.t>3||t-m.last>.25){this.clock={t,a,last:t,late:c.state==='running'?m?.late||0:0};return}m.last=t;
      if(t-m.t>=2){m.late=t-m.t-(a-m.a)>.06?m.late+1:0;m.t=t;m.a=a;if(m.late>=2)this.setLight(true)}}
    setLight(on){this.light=on;PB3D.echoes(this.ctx,on?6:18);for(const o of this.rooms.values())o.pair(!on)}
    /* what is round the listener: the walls near by, and how much of the next room is already here */
    around(){const e=this.ear,sp=this.space,L=this.here;
      if(this.near()&&(this.turn%4===1||this.turn<3)){ /* the nearest surfaces, for the first echoes */
        const S=this.sides=sp.sides(e),a=S?{left:S[0].d,right:S[1].d,front:S[2].d,back:S[3].d}:sp.around(e.x,e.z),p=this.push,fl=sp.ground(e.x,e.z),k=.62+.17*p,none=L.open&&!L.outdoor?.walls||L.dead;
        /* what a surface sends straight back: what it doesn't soak up, less what its roughness scatters. The scattered part is in the room's own sound */
        const give=(m,k)=>{const M=PBSpace.materials[m]||(typeof m==='object'&&m)||PBSpace.materials.stone,r=M.rough??.15;return (M.soak.length===9?[M.soak[2],M.soak[4],M.soak[6]]:M.soak).map((v,i)=>Math.sqrt(Math.max(0,1-Math.min(1,v+(L.full??.03)*.5))*(1-Math.min(.9,r*[.5,1,2][i])))*k)},zero=[0,0,0];
        /* nobody stands in the very middle, and no wall is quite flat. With both sides just as far off their echoes land together, in both ears at once, and a voice straight ahead is heard twice (tests/midway.cjs) */const d=[a.left*.97,a.right*1.03,a.front*.98,a.back*1.03,Math.max(.4,L.high-e.y),e.y],w=[0,1,2,3].map(i=>none?zero:give(S?S[i].mat:L.wall,k)),v=[...d,...w.flat(),...(none||L.open?zero:give(L.roof??L.wall,k)),...(L.dead?zero:give(fl,.66))],key=v.map(x=>x.toFixed(2)).join();
        if(key!==this.box){this.box=key;this.walls(v)}}
      /* near an open doorway you begin to hear the next room as if you were in it */
      const {share,beside}=sp.share(L,e);this.beside=beside;this.shares=share;
      /* in the doorway itself there are no walls close on either side to send anything back. They come in over the first step into a room, so the echoes of a narrow place don't start all at once */
      this.sill=Math.max(.1,Math.min(1,2*share.get(L)-1));this.press()}
    /* Against a wall the bass of a room swells, because what arrives and what the wall sends back are still in step there: 3 dB at a wall, 6 where two meet (Waterhouse 1955, JASA 27, 247). The closer you are the higher up it reaches. Blind people find walls by it within about a metre (Ashmead and Wall 1999).
       Direct sounds do this already, by way of their first echoes. This is for the room's own sound */
    press(){const S=this.sides,p=Math.min(2,this.push),L=this.here;this.swell.forEach((f,i)=>{const d=S&&!L.dead&&!L.open?Math.min(S[2*i].d,S[2*i+1].d):99;this.glide(f.frequency,clamp(57/Math.max(.15,d),10,400));this.glide(f.gain,d<4?3*(1+.7*p)*this.sill:0)})}
    /* play each room's late sound: here, through a doorway, or not at all */
    rings(busy,any){const L=this.here,share=this.shares;
      for(const [r,o] of this.rooms){if(busy.has(r))o.last=this.turn;const awake=!(this.light&&r!==L&&this.fps)&&o.last!==undefined&&this.turn-o.last<(Math.max(...r.T)+.5)*(this.fps||60);o.wake(awake||r===L&&any);o.hear(Math.sqrt(share.get(r)||0),awake&&r!==L?this.spill(r):null)}}
    /* a line with clear:true is given room. While it lasts, everything else in the world is turned down by as much as it takes for the line to stand 6 dB above it where speech is, and never by more than 10 dB, or 4 for the player's own feet. clear: 9 asks for 9 dB.
       What is far off or behind a wall stays as faint as it is. Sounds with keep:true are left alone. If you play a node of your own, not a clip, say which clip is behind it with clip: (and its delay, offset, rate and loop). Guards hear what they always did */
    makeRoom(){const t=this.ctx.currentTime,lines=[...this.said];for(const s of this.sources)if(s.clear)lines.push(s);const on=lines.filter(s=>!s.ended&&!s.going&&clipOf(s)&&t>s.from-.1);if(!on.length&&!this.giving)return;
      let want=Infinity;const E=this.here.E[1],wet=s=>s.sends&&(s.mine||s.home===this.here)?(s.wet*s.ref)**2*E:0;/* half of what the room does to a line helps it, the rest blurs it */
      for(const s of on)want=Math.min(want,loudness(clipOf(s)).usual*s.g**2*((s.plainly||0)**2+.5*wet(s))*db(typeof s.clear==='number'?s.clear:6)**2);
      let all=0,fixed=0,fresh=0;const least=s=>s.mine?.63:.316;if(on.length)for(const s of this.sources){const b=clipOf(s);if(s.clear||!b){s.much=0;continue}if(!known.has(b)&&fresh++>1){s.much=0;continue}
        const v=loudness(b),at=(s.offset||0)+Math.max(0,t-s.from)*(s.rate||1),i=Math.floor(at/HOP),p=s.mine?1/Math.max(.5,Math.hypot(s.mine.x,s.mine.y,s.mine.z)):s.plainly||0;
        s.much=(s.loop?v.usual:Math.max(v.e[i]||0,v.e[i+1]||0,v.e[i+2]||0))*s.g**2*(p*p+wet(s));if(s.keep)fixed+=s.much;else all+=s.much}
      const k=on.length&&all+fixed>want?Math.sqrt(Math.max(0,want-fixed)/Math.max(1e-12,all)):1;this.giving=on.length>0;
      for(const s of this.sources){const g=s.clear||s.keep?1:Math.max(least(s),Math.min(1,k)),q=s.give.gain,was=q.want??1;if(Math.abs(g-was)>.02||g===1&&was!==1){q.want=g;q.setTargetAtTime(g,t,g<was?.06:.3);if(g<1)this.giving=true}}}
    /* once a frame. dt in seconds */
    frame(dt=1/60){if(!this.tree)return;this.dt=Math.max(dt,1/250);this.count=(this.count||0)+1;this.keepUp();for(const [id,m] of this.moving){let o=m.d.open+m.rate*dt;if(!m.rate||(m.to-o)*m.rate<=0){o=m.to;this.moving.delete(id)}this.space.door(id,o);m.d.onmove?.(o)}
      const e=this.ear;this.listener(e.x,e.z,e.h);this.turn++;this.weather?.frame(dt);
      this.around();const busy=new Set;for(const s of this.sources)for(const [r,g] of s.sends)if(g.gain.want>0)busy.add(r);this.rings(busy,this.sources.size>0);
      /* far more sounds than a phone needs at once: the faintest give way */
      const MOST=this.light?12:22;if(this.sources.size>MOST){const l=[...this.sources].filter(s=>!s.rain).sort((a,b)=>(b.heard||0)-(a.heard||0));l.forEach((s,i)=>s.cull=i>=MOST&&!s.mine)}else for(const s of this.sources)s.cull=false;
      for(const a of this.answers.values())a.hear();
      let i=0;for(const s of this.sources)if(!s.done||s.x!==s.lx||s.z!==s.lz||(this.turn+i++)%3===0){s.update(false);s.done=true;s.lx=s.x;s.lz=s.z}this.makeRoom()}
  }
  /* start it up: await PBWorld.create(ctx,{out, flat, bank:name=>AudioBuffer, push}) */
  async function create(ctx,o={}){const u=new URL('world-worklet.js',base),add=async()=>{try{await ctx.audioWorklet.addModule(u)}catch(e){const r=await fetch(u);if(!r.ok)throw e;const b=URL.createObjectURL(new Blob([await r.text()],{type:'text/javascript'}));await ctx.audioWorklet.addModule(b);URL.revokeObjectURL(b)}};const [wasm]=await Promise.all([o.late===false?null:fetch(new URL('late.wasm',base)).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null),PB3D.load(ctx,o.fit||{}),add()]);/* the clicks are made now, so that the first one in play costs no more than the rest */for(const k of [0,1]){const b=tongue(ctx,k);for(let i=0;i<3;i++)spreadOut(ctx,b,i)}return new World(ctx,{...o,wasm})}
  return{create,World,ring,echoes,bring,keepEchoes,depack,reply,wire,tongue,cutoff,version:'2.38'};
})();
globalThis.PBWorld=PBWorld;
