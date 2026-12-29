/* The world as one acoustic space, on top of pb3d. WORLD.md says how to use it.
   PBSpace works out how sound gets from one point to another: straight there, round corners, through doorways, through walls, and as reverberation.
   It touches no audio, so the player's ears and every guard's ears use exactly the same answer.
   PBWorld plays sounds through that answer. Metres; x right, z towards you, north is -z; heading 0 faces north, positive turns right. */
'use strict';
const PBSpace=(()=>{
  const EPS=.02,EAR=1.6,hyp=Math.hypot,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),db=a=>Math.pow(10,-a/20);
  /* What things are made of, at 250 Hz, 1 kHz and 4 kHz. soak: share of a sound lost each time it bounces. stop: decibels lost going through.
     rough: share of a 1 kHz sound scattered at a bounce instead of mirrored, half that at 250 Hz and twice at 4 kHz.
     Real stone stops nearly everything; these figures let a little through, because a game needs you to know someone is there. */
  const materials={
    stone:{rough:0.2,soak:[.045,.055,.09],stop:[12,25,44]},  brick:{rough:0.25,soak:[.05,.07,.1],stop:[12,25,42]},     concrete:{rough:0.1,soak:[.03,.04,.06],stop:[14,30,48]},
    tile:{rough:0.1,soak:[.02,.025,.04],stop:[12,25,42]},    metal:{rough:0.15,soak:[.05,.035,.04],stop:[8,20,34]},    glass:{rough:0.05,soak:[.12,.06,.04],stop:[6,14,25]},
    wood:{rough:0.2,soak:[.16,.12,.14],stop:[6,13,27]},      plaster:{rough:0.1,soak:[.12,.09,.1],stop:[20,34,45]},    earth:{rough:0.5,soak:[.25,.5,.65],stop:[15,34,54]},
    grit:{rough:0.5,soak:[.2,.4,.55],stop:[14,30,48]},       cloth:{rough:0.5,soak:[.3,.65,.8],stop:[1.5,5,12]},      carpet:{rough:0.3,soak:[.15,.45,.7],stop:[3,8,16]},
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
  const mat=m=>typeof m==='object'&&m?m:materials[m]||materials.stone, AIR=[.0003,.0011,.006], F=[250,1000,4000], EDGE=[.79,1.26];
  /* 1D acoustic diffusion model for long enclosures (Picaut, Simon & Polack 1999, Applied Acoustics 56(4):217-240;
     Eyring damping from Billon, Picaut & Sakout 2008, Applied Acoustics 69(1):68-74).
     Fades smoothly from 0 at L/max(W,H) <= 3.5 to 1 at L/max(W,H) >= 7.0 so ordinary rooms are untouched. */
  const longRoom=(X,Z,H,free,T4)=>{
    const L=Math.max(X,Z),W=Math.min(X,Z),a=L/Math.max(W,H),u=clamp((a-3.5)/3.5,0,1),w=u*u*(3-2*u);
    if(w<=0)return null;
    const D=343*free/3,mu=13.815510557964274/T4,kap=Math.sqrt(mu/D),t0=2*free/343,stops=[0,L/3,L];
    const kernel=(d,t)=>{
      const dc=clamp(d,0,L),te=Math.hypot(Math.max(0,t),t0),u4=4*D*te;
      let ks=0;
      if(u4<=.5*L*L){
        for(let n=-2;n<=2;n++){const a1=dc+2*n*L,a2=(2*n+1)*L;ks+=Math.exp(-(a1*a1)/u4)+Math.exp(-(a2*a2)/u4)}
        ks*=L/Math.sqrt(Math.PI*u4);
      }else{
        ks=1;const p=Math.PI/L;
        for(let k=1;k<=12;k++){const e=Math.exp(-(k*p)*(k*p)*D*te);if(e<1e-6)break;ks+=(Math.cos(k*p*dc)+(k&1?-1:1))*e}
        if(ks<0)ks=0;
      }
      return(1-w)+w*ks;
    };
    const gain=d=>{
      const dc=clamp(d,0,L),kL=kap*L,gs=kL<1e-4?1:.5*kL*(Math.exp(-kap*dc)+Math.exp(-kap*(2*L-dc))+2*Math.exp(-kL))/(1-Math.exp(-2*kL));
      return Math.sqrt((1-w)*Math.exp(-mu*dc/343)+w*gs);
    };
    const mix=d=>{
      const dc=clamp(d,0,L);let i=0;while(i<stops.length-2&&dc>=stops[i+1])i++;
      const b=clamp((dc-stops[i])/(stops[i+1]-stops[i]||1),0,1);
      return[i,i+1,Math.sqrt(1-b),Math.sqrt(b)];
    };
    return{w,L,W,H,D,mu,kap,t0,stops,kernel,gain,mix};
  };
  /* Near-field 1D diffusion T20/T_Eyring ratio rho(eta) for the regularised (t0 = 2*free/c) 3-tap kernel,
     where eta = mu*L^2/(pi^2*D). Used when r.lasts gives measured local decay times in a long room, so longitudinal
     spreading is not counted twice. */
  const longUnbias=(tm,L,D,w)=>{
    let te=tm;
    for(let j=0;j<2;j++){const eta=13.815510557964274*L*L/(Math.PI*Math.PI*D*te),rho=1-w*(.08/(1+Math.pow(5.5/Math.max(1e-6,eta),2.8)));te=tm/rho}
    return te;
  };
  /* Fresnel's integrals, C and minus S, to within .002 */
  const fres=v=>{const x=Math.abs(v),f=(1+.926*x)/(2+1.792*x+3.104*x*x),g=1/(2+4.142*x+3.492*x*x+6.67*x*x*x),t=Math.PI*x*x/2,c=Math.cos(t),s=Math.sin(t),C=.5+f*s-g*c,S=.5-f*c-g*s;return v<0?[-C,S]:[C,-S]};
  /* Bessel J0, J1, Y0, Y1 (Abramowitz & Stegun 9.4) and rigid-cylinder scattering efficiency Q_s(ka) = sigma_s / (2a)
     (Morse & Ingard 1968; Twersky 1962; Huisman & Attenborough 1991, JASA 90:2664-2677). */
  function besselJY01(x){
    if(x<8){const y=x*x;
      const j0=(57568490574+y*(-13362590354+y*(651619640.7+y*(-11214424.18+y*(77392.33017-y*184.9052456)))))/(57568490411+y*(1029532985+y*(9494680.718+y*(59272.64853+y*(267.8532712+y)))));
      const j1=x*(72362614232+y*(-7895059235+y*(242396853.1+y*(-2972611.439+y*(15704.4826-y*30.16036606)))))/(144725228442+y*(2300535178+y*(18583304.74+y*(99447.43394+y*(376.9991397+y)))));
      const y0=(-2957821389+y*(7062834065+y*(-512359803.6+y*(10879881.29+y*(-86327.92757+y*228.4622733)))))/(40076544269+y*(745249964.8+y*(7189466.438+y*(47447.2647+y*(226.1030244+y)))))+0.6366197723675814*j0*Math.log(x);
      const y1=x*(-4900604943000+y*(1275274390000+y*(-51534381390+y*(734926455.1+y*(-4237922.726+y*8511.937935)))))/(24995805700000+y*(424441966400+y*(3733650367+y*(22459040.02+y*(102042.605+y*(354.9632885+y))))))+0.6366197723675814*(j1*Math.log(x)-1/x);
      return[j0,j1,y0,y1]}
    const z=8/x,y=z*z,x0=x-0.7853981633974483,x1=x-2.356194490192345,s=Math.sqrt(0.6366197723675814/x);
    const p0=1+y*(-0.1098628627e-2+y*(0.2734510407e-4+y*(-0.2073370639e-5+y*0.2093887211e-6)));
    const q0=-0.1562499995e-1+y*(0.1430488765e-3+y*(-0.6911147651e-5+y*(0.7621095161e-6-y*0.934945152e-7)));
    const p1=1+y*(0.183105e-2+y*(-0.3516396496e-4+y*(0.2457520174e-5-y*0.240337019e-6)));
    const q1=0.04687499995+y*(-0.2002690873e-3+y*(0.8449199096e-5+y*(-0.88228987e-6+y*0.105787412e-6)));
    return[s*(Math.cos(x0)*p0-z*Math.sin(x0)*q0),s*(Math.cos(x1)*p1-z*Math.sin(x1)*q1),s*(Math.sin(x0)*p0+z*Math.cos(x0)*q0),s*(Math.sin(x1)*p1+z*Math.cos(x1)*q1)]}
  function cylQ(ka){
    if(ka<1e-4)return 0;
    const N=Math.max(12,Math.ceil(ka*1.5+14)),M=N+16,[j0,j1,y0,y1]=besselJY01(ka),J=new Float64Array(M+2),Y=new Float64Array(N+2);
    J[M]=1e-30;for(let n=M;n>=1;n--){J[n-1]=2*n/ka*J[n]-J[n+1];if(Math.abs(J[n-1])>1e100)for(let k=n-1;k<=M;k++)J[k]*=1e-100}
    const sc=Math.abs(j0)>Math.abs(j1)?j0/J[0]:j1/J[1];for(let n=0;n<=N+1;n++)J[n]*=sc;
    Y[0]=y0;Y[1]=y1;for(let n=1;n<=N;n++){Y[n+1]=2*n/ka*Y[n]-Y[n-1];if(Math.abs(Y[n+1])>1e150)break}
    let sum=j1*j1/(j1*j1+y1*y1);
    for(let n=1;n<=N;n++){const jp=.5*(J[n-1]-J[n+1]),yp=.5*(Y[n-1]-Y[n+1]),t=2*jp*jp/(jp*jp+yp*yp);if(!Number.isFinite(t))break;sum+=t;if(n>ka&&t<1e-12)break}
    return 2/ka*sum}
  /* Effective Schroeder T20 of a power-law x exponential energy decay env(t) = exp(-13.8155*t/tExp) * spread(t). */
  function spreadDecay(tExp,spreadFn){
    const M=160,dur=Math.min(8,Math.max(.3,tExp*1.8)),dt=dur/M,e=new Float64Array(M),s=new Float64Array(M);
    for(let i=0;i<M;i++){const t=(i+.5)*dt;e[i]=Math.exp(-13.8155*t/tExp)*spreadFn(t)}
    let acc=0;for(let i=M-1;i>=0;i--){acc+=e[i];s[i]=acc}
    if(s[0]<=0)return Math.max(.05,tExp);
    let a=-1,b=-1;for(let i=0;i<M;i++){const d=10*Math.log10(s[i]/s[0]+1e-30);if(a<0&&d<-5)a=i;if(b<0&&d<-25){b=i;break}}
    if(a<0||b<0||b-a<2)return Math.max(.05,tExp);
    let sx=0,sy=0,sxx=0,sxy=0,c=b-a;for(let i=a;i<b;i++){const x=i*dt,y=10*Math.log10(s[i]/s[0]+1e-30);sx+=x;sy+=y;sxx+=x*x;sxy+=x*y}
    const sl=(c*sxy-sx*sy)/(c*sxx-sx*sx);return sl<0?clamp(-60/sl,.05,7):Math.max(.05,tExp)}
  function outdoorKind(r){
    if(!r.open||r.dead||r.tank)return null;
    if(r.open==='courtyard'||r.courtyard)return 'courtyard';
    if(r.open==='street'||r.street)return 'street';
    if(r.open==='wood'||r.wood||(r.trees!=null&&r.trees>0))return 'wood';
    if(r.wall_open&&r.wall_open!=='sky')return 'courtyard';
    return null}
  /* Outdoor acoustic models grounded in published measurements:
     - Courtyard: open-top Eyring (alpha_sky = 1) + ISO 9613-1 air (Garcia-Quesada et al. 2026, Acoustics 8(4), 82).
     - Street canyon: Picaut, Simon & Hardy 1999 (JASA 106:2638) 1D diffusion + Onaga & Rindel 2007 (Appl. Acoust. 68:310) facade scattering + Kang 2000 view factor.
     - Wood/forest: Morse/Twersky/Huisman & Attenborough 1991 (JASA 90:2664) rigid-cylinder trunk scattering + 2D diffusion & canopy escape (Shelley et al. 2013, DAFx-13; Kaneko & Gamper 2021, MMSP). */
  function outdoorSound(r,kind,p){
    const X=r.x[1]-r.x[0],Z=r.z[1]-r.z[0],H=r.high,V=X*Z*H,full=r.full??.03,real=1-Math.min(1,p),baseOut=r._out??(r._out=r.out??OUT);
    const f=spread(mat(r.floor).soak),wm=mat(r.wall_open??(kind==='wood'?'wood':r.wall)),w=spread(wm.soak);
    let tone,E3,eff3,out=baseOut,free=4*V/(2*(X+Z)*H+2*X*Z),meta;
    if(kind==='courtyard'){
      const walls=2*(X+Z)*H,fl=X*Z,S=walls+2*fl,cap=walls/(walls+fl);
      const raw=OCT.map((_,i)=>{const a=Math.min(.95,(walls*w[i]+fl*f[i]+fl)/S+full);return 1/(-S*Math.log(1-a)/(.161*V)+343*AIR9[i]/60)});
      const mid=r.secs??raw[4],long=clamp(.7*Math.pow(mid/.7,1+.42*p),.08,5.5),k=long/raw[4];
      tone=raw.map((t,i)=>Math.max(.05,Math.min(t*Math.pow(k,k>1?HOLD[i]:1),.8*60/343/AIR9[i])));
      E3=[2,4,6].map(idx=>{const a=Math.min(.95,(walls*w[idx]+fl*f[idx]+fl)/S+full),A=S*a;return cap*16*Math.PI/(A/(1-a)+4*(AIR9[idx]/4.343)*V)});
      eff3=[tone[2],tone[4],tone[6]];meta={kind,wMid:w[4],rough:wm.rough??.2}}
    else if(kind==='street'){
      const W=r.wide??Math.min(X,Z),L=Math.max(X,Z),along=X<=Z?'z':'x',s=r.rough??wm.rough??.2;
      const Fws=(H+W-hyp(W,H))/(2*H),Sw=2*H*L,Sg=W*L,Sopen=W*L+2*W*H,S=Sw+Sg+Sopen,Vs=W*H*L;
      const mfp=2*W*H/(W+H),Ddiff=mfp*343/3,t0=Math.max(.005,mfp/343),wallCap=2/Math.PI*Math.atan(2*H/W),rRef=Math.max(2,W/2);
      const gam=OCT.map((_,i)=>{const we=Math.min(.95,w[i]+s*2*Fws),a=Math.min(.95,(Sw*we+Sg*f[i]+Sopen)/S+full);return -S*Math.log(1-a)/(4*Vs/343)+343*AIR9[i]/4.343});
      const raw=gam.map(g=>13.8155/g),sf=t=>1/Math.sqrt(1+t/t0),effMid=spreadDecay(raw[4],sf);
      const mid=r.secs??effMid,long=clamp(.7*Math.pow(mid/.7,1+.42*p),.08,5.5),k=long/effMid;
      tone=raw.map((t,i)=>Math.max(.05,Math.min(t*Math.pow(k,k>1?HOLD[i]:1),.8*60/343/AIR9[i])));
      E3=[2,4,6].map(idx=>{const we=Math.min(.95,w[idx]+s*2*Fws),a=Math.min(.95,(Sw*we+Sg*f[idx]+Sopen)/S+full),g=gam[idx];
        return wallCap*(4*Math.PI*343*(1-a)/(W*H))*(1/(2*Math.sqrt(Ddiff*g)))*Math.exp(-rRef*Math.sqrt(g/Ddiff))});
      eff3=[2,4,6].map(idx=>spreadDecay(tone[idx],sf));free=mfp;meta={kind,W,H,along,t0,wMid:w[4],rough:s}}
    else{ /* wood / forest */
      const N=typeof r.trees==='number'?r.trees:.18;
      if(N<=0)return false;
      const D=r.trunk??.18,rad=D/2,R=Math.sqrt(X*Z/Math.PI),rMin=1/Math.sqrt(Math.PI*N),t0=Math.max(.004,2*rMin/343),tv=Math.max(.01,(2-f[4])*H/(2*343));
      const sig=OCT.map(freq=>cylQ(2*Math.PI*freq*rad/343)*D);
      const raw=OCT.map((_,i)=>{const ls=1/(N*sig[i]+1e-12),gBal=6.91*343/R,gDiff=2.8915*343*ls/(R*R),gHor=1/(1/gBal+1/gDiff);
        return 13.8155/(gHor+343*N*sig[i]*w[i]+343*.007*(OCT[i]/4000)**2+343*AIR9[i]/4.343)});
      /* .007 a metre at 4 kHz, four times that an octave up: twigs, needles and cold air. Set so that 4 kHz rings as in the Koli forest (figure 4 of Shelley et al.), as no paper read here gives it */
      const sf=t=>1/((1+t/t0)*(1+t/tv)),effMid=spreadDecay(raw[4],sf);
      const mid=r.secs??effMid,long=clamp(.7*Math.pow(mid/.7,1+.42*p),.08,5.5),k=long/effMid;
      tone=raw.map((t,i)=>Math.max(.05,Math.min(t*Math.pow(k,k>1?HOLD[i]:1),.8*60/343/AIR9[i])));
      E3=[2,4,6].map(idx=>Math.PI*N*sig[idx]/(4*rMin));
      out=OCT.map((_,i)=>baseOut[i]+Math.max(-24,10*Math.log10((sig[i]+1e-9)/(sig[4]+1e-9))));
      eff3=[2,4,6].map(idx=>spreadDecay(tone[idx],sf));free=2*rMin;meta={kind,N,D,rMin,t0,tv}}
    if(r.lasts){tone=[...r.lasts];eff3=[tone[2],tone[4],tone[6]]}
    const live=Math.pow(.4,1-real)*clamp(Math.pow(eff3[1]/.7,.42*p),.35,2.2);
    r.tone=tone;r.T=eff3.map(t=>clamp(t,.05,7));r.E=E3.map(e=>Math.min(e,1.4+40*real)*live*(r.wet??1)**2);
    r.out=out;r.real=p<=0;r.free=free;r.V=V;r.outdoor=meta;r.back=(m,k)=>Math.sqrt(1-Math.min(1,mat(m).soak[1]+full*.5))*k;
    return true}

  class Space{
    constructor(world={},push=1){this.push=push;this.load(world)}
    load({rooms={},doors=[],props=[],patches=[],answers=[],curves=[],domes=[],dishes=[],rule=null,cover=null}={}){
      this.cover=cover?.map(([a,b,c,d])=>({x:[Math.min(a,b),Math.max(a,b)],z:[Math.min(c,d),Math.max(c,d)]}))||null; /* for a map made of plain overlapping rectangles: where there is air at all. Rooms then say which part is which with test(x,z) */
      Object.assign(this,{curves,domes,dishes,rule,answers:answers.map((a,i)=>({id:'answer'+i,kind:'pipe',y:1,...a}))});
      this.rooms=Object.entries(rooms).map(([id,r])=>({id,high:r.open?20:4,wall:'stone',floor:'stone',...r,x:[Math.min(...r.x),Math.max(...r.x)],z:[Math.min(...r.z),Math.max(...r.z)]}));
      this.byId=Object.fromEntries(this.rooms.map(r=>[r.id,r]));
      this.doors=doors.map((d,i)=>this.#door({id:'door'+i,w:1.2,high:2.2,kind:'gap',...d}));
      this.props=props.map(p=>{const box=Array.isArray(p.x),w=(p.w??.8)/2,e=(p.d??p.w??.8)/2;return{high:2.6,mat:'stone',...p,x:box?p.x:[p.x-w,p.x+w],z:box?p.z:[p.z-e,p.z+e]}});
      for(const d of this.doors)if(d.swing!=null&&d.kind==='door')this.props.push(this.#hang(d));
      this.patches=patches;this.rooms.forEach(r=>this.#sound(r));this.#nodes();this.version=(this.version||0)+1;return this}
    set(push){this.push=push;this.rooms.forEach(r=>this.#sound(r));this.#nodes();this.version++}
    /* Pushed further, doors and walls take more of the treble and a little less of the bass: a voice becomes an unmistakable murmur, not silence */
    /* a doorway is a short passage through the wall between two rooms */
    #door(d){const a=this.byId[d.a],b=this.byId[d.b];if(!a||!b)throw new Error(`Door ${d.id}: no room called ${a?d.b:d.a}`);
      if(d.across){d.mid=d.across==='x'?d.z:d.x;d.deep=[d.mid-.1,d.mid+.1];d.span=[d[d.across]-d.w/2,d[d.across]+d.w/2]}else{
      const gx=Math.max(a.x[0],b.x[0])-Math.min(a.x[1],b.x[1]),gz=Math.max(a.z[0],b.z[0])-Math.min(a.z[1],b.z[1]);
      d.across=gx>gz?'z':'x';                                  // the way the opening is wide
      const n=d.across==='x'?'z':'x',c=d[d.across],lo=a[n][1]<=b[n][0]+.5?a[n][1]:b[n][1],hi=a[n][1]<=b[n][0]+.5?b[n][0]:a[n][0];
      d.span=[c-d.w/2,c+d.w/2];d.deep=[Math.min(lo,hi)-.08,Math.max(lo,hi)+.08];d.mid=(d.deep[0]+d.deep[1])/2}
      d.box=d.across==='x'?{x:d.span,z:d.deep}:{x:d.deep,z:d.span};d.at={x:d.across==='x'?d.x:d.mid,z:d.across==='x'?d.mid:d.z};
      d.open=d.kind==='gap'?1:clamp(d.open??0,0,1);d.leaf=mat(d.mat??(d.kind==='curtain'?'cloth':'wood')).stop;this.#leaf(d);return d}
    /* a door that swings into one of its rooms stands out from the wall when open, and is a thing in the way like any other. Bodies pass it: it is there to be heard, not bumped into */
    #hang(d){const r=this.byId[d.swing],n=d.across==='x'?'z':'x';if(!r||(d.swing!==d.a&&d.swing!==d.b))throw new Error(`Door ${d.id}: it can only swing into ${d.a} or ${d.b}`);
      const up=(r[n][0]+r[n][1])/2>d.mid,at=up?d.deep[1]-.06:d.deep[0]+.06,end=at+(up?1:-1)*d.w*.92,e=d.span[d.hinge?1:0]+(d.hinge?.025:-.025);
      return d.stand={leaf:d,high:d.high,mat:d.mat??'wood',[n]:[Math.min(at,end),Math.max(at,end)],[d.across]:[e-.02,e+.02],part:this.#stands(d)}}
    #stands(d){return clamp((d.open-.5)*2,0,1)}
    #leaf(d){const p=this.push;d.loss=[0,1,2].map(i=>{const shut=d.leaf[i]*(1+[-.12,.1,.4][i]*p);return -20*Math.log10(Math.max(db(shut),Math.pow(d.open,.8)))})}
    door(id,open){const d=this.doors.find(d=>d.id===id);if(!d)throw new Error('No door called '+id);d.open=clamp(open,0,1);this.#leaf(d);if(d.stand){const was=d.stand.part;d.stand.part=this.#stands(d);if(was>0!==d.stand.part>0)this.#nodes()}this.version++;return d}
    /* how a room answers: how long it rings, and how loud that is next to the sound itself at one metre. push drives each room away from an ordinary one */
    #sound(r){const ok=outdoorKind(r);if(ok&&outdoorSound(r,ok,this.push))return;delete r.outdoor;
      const p=this.push,X=r.x[1]-r.x[0],Z=r.z[1]-r.z[0],H=r.high,V=X*Z*H,walls=2*(X+Z)*H,fl=X*Z,S=walls+2*fl,w=mat(r.open?(r.wall_open??'sky'):r.wall).soak,f=mat(r.floor).soak,c=mat(r.open?'sky':r.roof??r.wall).soak,full=r.full??.03;
      const T=[],E=[];for(let i=0;i<3;i++){const A=walls*w[i]+fl*f[i]+fl*c[i]+S*full,a=Math.min(.95,A/S),t=.161*V/(-S*Math.log(1-a)+4*AIR[i]*V);T[i]=t;E[i]=16*Math.PI/(A/(1-a)+4*AIR[i]*V)}
      const mid=r.secs??T[1],long=clamp(.7*Math.pow(mid/.7,1+.42*p),.12,5.5),real=1-Math.min(1,p),live=Math.pow(.13,1-real)*clamp(Math.pow(long/.7,.42*p),.12,2.6);   /* at push 1, kept under what a real empty room would do, so you can still tell where things are. At push 0, as loud as life */
      r.T=T.map(t=>clamp(t/T[1]*long,.08,7));r.E=E.map(e=>Math.min(e,1.4+40*real)*live*(r.wet??1)**2);if(r.open){r.T=[.5,.45,.3];r.E=[.004,.004,.002]}
      if(r.dead){r.T=[.06,.05,.05];r.E=[1e-7,1e-7,1e-7]}          /* no echo at all */
      if(r.tank){r.T=(Array.isArray(r.tank)?r.tank:[24,15,3.5]).map(t=>t*(.7+.3*p));r.E=[.8,.8,.8].map(e=>e*(r.wet??1)**2)}
      /* the same answer in nine octaves, for the ear. Walls are stretched with push; the air is not */
      const flat=(q,u,o)=>OCT.map((_,i)=>{const A=(walls*q[i]+fl*u[i]+fl*o[i])/S+full;return -.161*V/(S*Math.log(1-Math.min(.95,A)))}),raw=flat(spread(w),spread(f),spread(c)),k=long/raw[4];
      r.tone=r.open||r.dead||r.tank?OCT.map((_,i)=>i<4?r.T[0]:i<6?r.T[1]:r.T[2]*[1,.7,.5][i-6]):raw.map((t,i)=>{const m=long*MOST[i],w=t*Math.pow(k,k>1?HOLD[i]:1),q=REAL[i-5],like=long>mid?mid*Math.pow(long/mid,HOLD[i]):long,near=v=>q?v*Math.pow(1/(q[0]/like+q[1])/v,.65*Math.min(1,p)):v; return near(Math.max(.05,Math.min(long*LEAST[i]*(i<5?1:clamp((long-.3)/.4,0,1)),.8*60/343/AIR9[i]),1/(1/Math.min(w,m)+343*AIR9[i]/60)))});
      /* or give the decay as measured in a real room: lasts, nine numbers in seconds */
      if(r.lasts){r.tone=[...r.lasts];if(!r.dead)r.E=[2,4,6].map(i=>{const a=1-Math.exp(-.161*V/r.lasts[i]/S);return Math.min(16*Math.PI*(1-a)/(S*a),1.4+40*real)*live*(r.wet??1)**2})} /* and how loud the room is follows from how long it lasts and how big it is */
      if(!r.open&&!r.dead&&!r.tank)r.T=[r.tone[2],r.tone[4],r.tone[6]];
      r.out??=OUT;r.real=p<=0;
      r.free=4*V/S;r.V=V;r.back=(m,k)=>Math.sqrt(1-Math.min(1,mat(m).soak[1]+full*.5))*k;
      r.long=r.open||r.dead||r.tank?null:longRoom(X,Z,H,r.free,r.tone[4]);
      if(r.long&&r.lasts){r.tone=r.tone.map(t=>longUnbias(t,r.long.L,r.long.D,r.long.w));r.T=[r.tone[2],r.tone[4],r.tone[6]];r.long=longRoom(X,Z,H,r.free,r.tone[4])}}
    /* Places where sound can turn a corner: both sides of every opening, the corners of things that block it, and where rooms run into each other */
    #nodes(){const N=[],add=(x,z,door,edge)=>N.push({x,z,door,edge:edge||door});this.edges=this.props.filter(p=>p.high>.3&&p.part!==0);
      for(const d of this.doors){const i=Math.min(.12,d.w*.2),deep=d.deep[1]-d.deep[0]>.5?[d.deep[0]+.08,d.deep[1]-.08]:[d.mid];for(const s of [d.span[0]+i,d.span[1]-i])for(const m of deep)d.across==='x'?add(s,m,d):add(m,s,d)}
      for(const p of this.props)if(p.high>1.4&&p.part!==0)for(const x of [p.x[0]-.15,p.x[1]+.15])for(const z of [p.z[0]-.15,p.z[1]+.15])if(this.clear(x,z,0))add(x,z,null,p);
      const air=this.cover||this.rooms;air.forEach((a,i)=>air.forEach((b,j)=>{if(i===j)return;for(const x of a.x)for(const z of b.z)if(x>b.x[0]&&x<b.x[1]&&z>a.z[0]&&z<a.z[1]){const sx=x===a.x[0]?1:-1,sz=z===b.z[0]?1:-1;const o={x,z,wall:{x:-sx,z:-sz}};this.edges.push(o);add(x+sx*.12,z+sz*.12,null,o)}}));
      this.nodes=N;N.forEach((n,i)=>{n.i=i;n.to=[]});for(let i=0;i<N.length;i++)for(let j=i+1;j<N.length;j++){const v=this.see(N[i],N[j]);if(v){N[i].to.push([N[j],v]);N[j].to.push([N[i],v])}}}
    in(b,x,z,m=0){return x>=b.x[0]+m&&x<=b.x[1]-m&&z>=b.z[0]+m&&z<=b.z[1]-m}
    /* the room at a point; the nearest one if the point is in a wall */
    at(x,z){if(this.cover)return this.rooms.find(r=>r.test(x,z))||this.rooms.at(-1);let best=null,far=1e9;for(const r of this.rooms){const d=hyp(Math.max(r.x[0]-x,0,x-r.x[1]),Math.max(r.z[0]-z,0,z-r.z[1]));if(d<far-1e-6){far=d;best=r}}return best}
    ground(x,z){for(const p of this.patches){if(Array.isArray(p.x)?this.in(p,x,z):hyp(p.x-x,p.z-z)<=(p.r??.8))return p.floor}return this.at(x,z)?.floor}
    /* does a body fit here? Doors less than half open are in the way */
    clear(x,z,body=.25){if(this.props.some(p=>!p.leaf&&this.in(p,x,z,-body)))return false;if(this.rooms.some(r=>r.round?((x-(r.x[0]+r.x[1])/2)/((r.x[1]-r.x[0])/2-body))**2+((z-(r.z[0]+r.z[1])/2)/((r.z[1]-r.z[0])/2-body))**2<=1:this.in(r,x,z,body)))return true;return this.doors.some(d=>d.open>=.5&&this.in({x:d.across==='x'?d.span:[d.deep[0]-body,d.deep[1]+body],z:d.across==='x'?[d.deep[0]-body,d.deep[1]+body]:d.span},x,z,0)&&Math.abs((d.across==='x'?x:z)-d.at[d.across])<=Math.max(.1,d.w/2-body))}
    /* the part of a line, 0 to 1, that is inside a box */
    #cut(a,b,x,z,m){let s=0,e=1;for(const [p,q,lo,hi] of [[a.x,b.x,x[0]+m,x[1]-m],[a.z,b.z,z[0]+m,z[1]-m]]){const d=q-p;if(Math.abs(d)<1e-9){if(p<lo||p>hi)return null}else{const u=(lo-p)/d,v=(hi-p)/d;s=Math.max(s,Math.min(u,v));e=Math.min(e,Math.max(u,v));if(s>e)return null}}return[s,e]}
    #blocks(p,a,b){if(p.part===0)return null;const c=this.#cut(a,b,p.x,p.z,0);if(!c)return null;const y=(u=>(a.y??EAR)+((b.y??EAR)-(a.y??EAR))*u);return Math.min(y(c[0]),y(c[1]))<p.high?c:null}
    /* a line that only clips the edge of an opening is not behind a wall yet. How much of one it meets, 0 to 1 */
    #whole(x,z,deep){let near=3,by=null;for(const d of this.doors){if(Math.abs((d.across==='x'?z:x)-d.mid)>deep/2+.4)continue;const k=hyp(Math.max(d.box.x[0]-x,0,x-d.box.x[1]),Math.max(d.box.z[0]-z,0,z-d.box.z[1]));if(k<near){near=k;by=d}}for(const o of this.edges)if(o.wall){const k=hyp(o.x-x,o.z-z);if(k<near){near=k;by=o}}return{w:Math.min(1,Math.max(deep/.6,near/.3)),by,more:15*Math.max(0,near-1)}}
    /* everything a straight line passes through: null if a wall or object is in the way, otherwise the doorways it uses. through: list the walls instead of giving up */
    see(a,b,through){const parts=[],doors=[],walls=[],len=hyp(a.x-b.x,a.z-b.z)||1e-6;
      for(const p of this.props){const c=this.#blocks(p,a,b);if(c){if(!through)return null;walls.push({mat:p.mat,deep:.4,k:(p.occ??1)*(p.part??1),by:p,w:clamp((c[1]-c[0])*len/Math.min(.4,p.x[1]-p.x[0],p.z[1]-p.z[0]),0,1)})}}
      if(this.cover)for(const r of this.cover){const c=this.#cut(a,b,r.x,r.z,0);if(c)parts.push([...c,null])}else for(const r of this.rooms){const c=this.#cut(a,b,r.x,r.z,EPS);if(c)parts.push([...c,r])}
      for(const d of this.doors){const c=this.#cut(a,b,d.box.x,d.box.z,0);if(c){parts.push([...c,null]);if(c[1]-c[0]>1e-4)doors.push(d)}}
      parts.sort((p,q)=>p[0]-q[0]);let at=0,last=null,end=0;/* cutting across the corner of a third room doesn't make a second wall all at once */const gap=(from,to,r)=>{const m=(from+to)/2;walls.push({mat:(last??r??(this.cover?this.at(a.x+(b.x-a.x)*m,a.z+(b.z-a.z)*m):null))?.wall??'stone',deep:(to-from)*len,k:1,apart:end>0?clamp((from-end)*len/.6,0,1):1,...this.#whole(a.x+(b.x-a.x)*m,a.z+(b.z-a.z)*m,(to-from)*len)});end=to};
      for(const [s,e,r] of parts){if(s>at+1e-4+(at===0||s>=1?.06/len:0)){if(!through)return null;gap(at,s,r)}if(e>at){at=e;last=r??last}}
      if(at<1-.06/len-1e-4){if(!through)return null;gap(at,1,null)}
      return{doors,walls,len}}
    /* What is left of a sound that has to squeeze through an opening or bend round something, from the wave sum for an edge (Fresnel's integrals), checked against realism/corners.py.
       The same sum counts just before you lose sight of a thing, so nothing jumps as you step round a corner. */
    #bend(a,o,b){const p=this.push,out=[0,0,0],dx=b.x-a.x,dz=b.z-a.z,d=hyp(dx,dz)||1e-6;let ay=a.y??EAR,by=b.y??EAR,e,u=.5,door=o.span;
      if(door){const x=o.across==='x',m=o.mid,qa=x?a.z:a.x,qb=x?b.z:b.x;if((qa-m)*(qb-m)>=0)return out;u=(m-qa)/(qb-qa);
        /* nobody goes through a low hatch standing up: whoever is in one has ducked under its top */
        const duck=(y,c,q)=>y-clamp(1-Math.abs(q-m),0,1)*clamp(1-(Math.abs(c-o.at[o.across])-o.w/2)/.5,0,1)*Math.max(0,y-(o.high-.2));ay=duck(ay,x?a.x:a.z,qa);by=duck(by,x?b.x:b.z,qb);e=o.span.map(v=>x?{x:v,z:m}:{x:m,z:v})}
      else if(o.wall){e=[o];u=clamp(((o.x-a.x)*dx+(o.z-a.z)*dz)/d/d,0,1)}
      else{if(!this.#between(a,o,b))return out;const E=this.#facing(a,o,b);if(!E)return out;e=E;u=clamp((((o.x[0]+o.x[1])/2-a.x)*dx+((o.z[0]+o.z[1])/2-a.z)*dz)/d/d,.02,.98)}
      /* how far round each edge is, in the measure the sum uses. Less than nothing on the other side of the straight line */
      const v=e.map(c=>{const k=dx*(c.z-a.z)-dz*(c.x-a.x);return Math.sign(k||1)*Math.sqrt(Math.max(0,hyp(c.x-a.x,c.z-a.z)+hyp(c.x-b.x,c.z-b.z)-d))});
      if(o.wall){const side=dx*o.wall.z-dz*o.wall.x>0;v[1]=side?99:-99}if(v[0]>v[1])v.reverse();if(!door&&!o.wall&&(v[0]>1.5||v[1]<-1.5))return out;
      const top=o.high??99,A=u*d,B=d-A,up=top-(ay+(by-ay)*u),h=top>50?99:Math.sign(up)*Math.sqrt(Math.max(0,hyp(A,top-ay)+hyp(B,top-by)-hyp(d,ay-by)));
      /* a solid right-angled corner passes on more than a thin edge would, because sound also slides along its two faces (the wedge term of Kouyoumjian and Pathak) */
      let more=1;if(o.wall){const t=q=>{const g=Math.atan2(-o.wall.z*(q.z-o.z),-o.wall.x*(q.x-o.x))+Math.PI/2;return clamp(g<0?g+2*Math.PI:g,0,1.5*Math.PI)},g=t(a),k=t(b),w=Math.abs(g-k);if(w>Math.PI+.02){const W=q=>.5774/(-.5-Math.cos(q/1.5));more=((W(w)+W(g+k))*2*Math.sin((w-Math.PI)/2))**2}}
      for(let i=0;i<3;i++){let sum=0;for(const f of EDGE){const k=2*Math.sqrt(F[i]*f/343),P=fres(k*v[0]),Q=fres(k*v[1]),T=h>=99?null:fres(k*h);let x=Q[0]-P[0],y=Q[1]-P[1];if(door&&v[0]*v[1]>0){/* well to one side, the two edges beat against each other. Over a whole octave most of that evens out */const e=v[0]>0?.5:-.5,cross=(P[0]-e)*(Q[0]-e)+(P[1]+e)*(Q[1]+e),turn=Math.PI/2*k*k*(v[1]*v[1]-v[0]*v[0]),even=Math.sqrt(Math.max(0,x*x+y*y+2*cross*(1-1/(1+.12*turn*turn)))/(x*x+y*y+1e-12));x*=even;y*=even}
          let gx=0,gy=0;if(!door&&!o.wall){/* the same for what comes round the two sides of a thing */const a0=P[0]+.5,a1=P[1]-.5,b0=.5-Q[0],b1=-.5-Q[1],turn=Math.PI/2*k*k*(v[1]*v[1]-v[0]*v[0]),X=a0+b0,Y=a1+b1,e=Math.sqrt(Math.max(0,X*X+Y*Y-2*(a0*b0+a1*b1)*(1-1/(1+.12*turn*turn)))/(X*X+Y*Y+1e-12))-1;gx=(X*e-Y*e)/2;gy=(X*e+Y*e)/2}[x,y]=[(x-y)/2,(x+y)/2];
          if(T){const s=T[0]+.5,t=T[1]-.5,c=(s-t)/2,g=(s+t)/2;[x,y]=[x*c-y*g,x*g+y*c]}if(!door){x=1-x+gx;y=-y+gy}sum+=x*x+y*y}
        out[i]=clamp(-10*Math.log10(more*sum/EDGE.length+1e-4),0,34)*[1,1+.05*p,1+.15*p][i]*(o.part??1)}return out}
    /* the two outermost points of a thing as seen along a line, one each side. Only the stretch beside the line counts: what reaches past either end of it is not in the way */
    #facing(a,o,b){const dx=b.x-a.x,dz=b.z-a.z,d=hyp(dx,dz)||1e-6,C=[[0,0],[1,0],[1,1],[0,1]].map(([i,j])=>{const x=o.x[i],z=o.z[j];return{x,z,u:((x-a.x)*dx+(z-a.z)*dz)/d,k:(dx*(z-a.z)-dz*(x-a.x))/d}});let lo=null,hi=null;
      const take=c=>{if(!lo||c.k<lo.k)lo=c;if(!hi||c.k>hi.k)hi=c};for(let i=0;i<4;i++){const p=C[i],q=C[(i+1)&3];if(p.u>=0&&p.u<=d)take(p);for(const at of [0,d])if((p.u-at)*(q.u-at)<0){const t=(at-p.u)/(q.u-p.u);take({x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t,k:p.k+(q.k-p.k)*t})}}return lo?[lo,hi]:null}
    /* does a thing stand between two points, rather than behind one of them? */
    #between(a,o,b){const dx=b.x-a.x,dz=b.z-a.z,d=hyp(dx,dz)||1e-6;let lo=9e9,hi=-9e9;for(const x of o.x)for(const z of o.z){const u=((x-a.x)*dx+(z-a.z)*dz)/d;lo=Math.min(lo,u);hi=Math.max(hi,u)}return hi>.02&&lo<d-.02}
    /* is this thing really in the way? If not, a path has no business going by its corner */
    #needs(a,o,b){const dx=b.x-a.x,dz=b.z-a.z,d=hyp(dx,dz)||1e-6,k=(x,z)=>(dx*(z-a.z)-dz*(x-a.x))/d;
      if(o.span){const x=o.across==='x',qa=x?a.z:a.x,qb=x?b.z:b.x;if((qa-o.mid)*(qb-o.mid)>1e-9)return false;const c=x?a.x+dx*(o.mid-qa)/(qb-qa):a.z+dz*(o.mid-qa)/(qb-qa);return c<o.span[0]+.3||c>o.span[1]-.3||qa===o.mid||qb===o.mid}
      if(o.wall)return k(o.x,o.z)*Math.sign(dx*o.wall.z-dz*o.wall.x)<.02;
      const v=this.#facing(a,o,b);return!!v&&v[0].k<.02&&v[1].k>-.02}
    /* a path by a corner that is not in the way of the straight line: only for when nothing better is open. Charged for how far out of its way it goes */
    #astray(a,n,b){const more=Math.max(0,hyp(a.x-n.x,a.z-n.z)+hyp(b.x-n.x,b.z-n.z)-hyp(a.x-b.x,a.z-b.z));return F.map(f=>Math.min(34,6+10*Math.log10(1+40*more*f/343)))}
    /* The loss along a whole path: every opening it goes through and every thing it goes round, each worked out between the one before and the one after. A thing that turns out not to be in the way of its neighbours only counts for how closely it is missed.
       links: {o: the thing, a: where the path meets it, b: where it leaves it}. odd: the path goes a silly way round, so use it only if there is no other */
    #along(a,links,b){const L=[...links],only=[];let odd=0,far=null;
      for(let i=0;i<L.length;i++){const o=L[i].o;if(o.span)continue;const p=L[i-1]?.b||a,n=L[i+1]?.a||b;if(this.#needs(p,o,n))continue;odd+=8;if(!this.see(p,n)){odd+=50;far=[p,L[i].a,n]}only.push(L.splice(i,1)[0]);i=-1}
      const loss=far?this.#astray(...far):[0,0,0];L.forEach((l,i)=>{const c=this.#bend(L[i-1]?.b||a,l.o,L[i+1]?.a||b);for(let k=0;k<3;k++)loss[k]+=c[k]+(l.o.loss?.[k]||0)});
      if(!far)for(const l of only){let i=0;const at=q=>hyp(q.x-a.x,q.z-a.z);while(i<L.length&&at(L[i].a)<at(l.a))i++;const c=this.#bend(L[i-1]?.b||a,l.o,L[i]?.a||b);for(let k=0;k<3;k++)loss[k]+=c[k]}return{loss,odd}}
    #passed(a,seen,skip,also){return seen.doors.filter(d=>d!==skip&&d!==also).sort((p,q)=>hyp(p.at.x-a.x,p.at.z-a.z)-hyp(q.at.x-a.x,q.at.z-a.z)).map(d=>({o:d,a:d.at,b:d.at}))}
    /* the things one stretch of a way only just misses. They count too, or a way would come out of nowhere the moment its first corner came into view */
    #brush(a,b,links){const o=[];for(const e of this.edges){if(links?.some(l=>l.o===e))continue;const l=this.#bend(a,e,b);if(l[0]>.05||l[1]>.05||l[2]>.05)o.push([e,l])}return o}
    #plus(loss,links,...lists){for(const g of lists)if(g)for(const [e,l] of g)if(!links.some(k=>k.o===e))for(let i=0;i<3;i++)loss[i]+=l[i];return loss}
    /* no sensible way goes through the same opening or round the same thing twice */
    #twice(links){for(let i=1;i<links.length;i++)for(let j=0;j<i;j++)if(links[i].o===links[j].o)return true;return false}
    /* what a straight line loses to the doorways it goes through and the things it only just misses */
    #graze(a,b,s){const loss=[0,0,0];for(const o of [...s.doors,...this.edges]){const l=this.#bend(a,o,b);for(let i=0;i<3;i++)loss[i]+=l[i]}return loss}
    #turn(a,n,b){let t=Math.atan2(b.x-n.x,b.z-n.z)-Math.atan2(n.x-a.x,n.z-a.z);t=Math.abs(t)%(2*Math.PI);return t>Math.PI?2*Math.PI-t:t}
    /* which way is best: short, and not losing much at 1 kHz: a metre more is worth 2 decibels. A silly way round only counts when there is no other */
    #dear(len,loss,odd=0){return 2.2*len+loss+odd*4}
    /* every way out from one pair of ears, worked out once and used for all sounds */
    from(p){const key=[p.x,p.z,this.version].join();if(p.tree?.key===key)return p.tree;const N=this.nodes,best=N.map(()=>null),open=[],start={x:p.x,z:p.z,y:p.y,under:p.under||0},loud=N.map(()=>null);
      const reach=(n,prev,seen)=>{let links,loss,odd;const brush=prev?prev.brush:this.#brush(start,n);if(prev&&prev.n.edge===n.edge){const l=prev.links.at(-1);links=[...prev.links.slice(0,-1),n.door?l:{...l,b:n}];({loss,odd}=prev)}
        else{const via=[...(prev?.links||[]),...this.#passed(prev?.n||start,seen,prev?.n.door,n.door)];links=[...via,{o:n.edge,a:n.door?.at||n,b:n.door?.at||n}];if(this.#twice(links))return;({loss,odd}=this.#along(start,via,n.door?.at||n));this.#plus(loss,links,brush)}
        const len=(prev?.len||0)+seen.len,cost=this.#dear(len,loss[1]+(n.door?.loss[1]||0),odd),noise=8.686*Math.log(Math.max(1,len))+loss[1]+(n.door?.loss[1]||0)+odd*4,o=best[n.i],q=loud[n.i],near=!o||cost<o.cost,most=!q||noise<q.noise-.01;if(!near&&!most)return;
        /* two are kept for each corner, the handiest and the loudest */const e={n,prev,len,loss,links,odd,cost,noise,brush,first:prev?prev.first:n};if(near)best[n.i]=e;if(most)loud[n.i]=e;open.push(e)};
      for(const n of N){const s=this.see(start,n);if(s){const own=n.door&&!s.doors.includes(n.door)?{...s,doors:[...s.doors,n.door]}:s;reach(n,null,own)}}
      while(open.length){let k=0;for(let i=1;i<open.length;i++)if(open[i].cost<open[k].cost)k=i;const e=open.splice(k,1)[0];if(best[e.n.i]!==e&&loud[e.n.i]!==e)continue;for(const [n,s] of e.n.to){if(n===e.prev?.n)continue;reach(n,e,n.door&&!s.doors.includes(n.door)?{...s,doors:[...s.doors,n.door]}:s)}}
      const t={key,start,best:[...new Set([...best,...loud])].filter(Boolean),room:this.at(p.x,p.z)};try{p.tree=t}catch(e){}return t}
    #air(len){const k=.6+.7*this.push;return[0,.02*k*len,.13*k*len]}
    /* the best way round between a pair of ears and a point: how long, what it lost, and where it seems to come from */
    route(t,q){let win=null;const ways=[];const s=this.see(t.start,q);if(s){const loss=this.#graze(t.start,q,s);for(const d of s.doors)for(let i=0;i<3;i++)loss[i]+=d.loss[i];win={len:s.len,loss,cost:this.#dear(s.len,loss[1]),x:q.x,z:q.z,last:s.doors.at(-1)||null,doors:[...s.doors].sort((p,o)=>hyp(o.at.x-q.x,o.at.z-q.z)-hyp(p.at.x-q.x,p.at.z-q.z)),rest:s.len,seen:true}}
      for(const e of t.best){if(win&&e.cost>=win.cost+40)continue;const v=this.see(e.n,q);if(!v)continue;const links=[...e.links,...this.#passed(e.n,v,e.n.door)];if(this.#twice(links))continue;const {loss,odd}=this.#along(t.start,links,q);this.#plus(loss,links,e.brush,this.#brush(e.n,q,links));let last=v.doors.filter(d=>d!==e.n.door).at(-1)||e.n.door||null;
        const len=e.len+v.len,cost=this.#dear(len,loss[1],odd);if(!odd)ways.push([len,loss]);if(win&&win.cost<=cost)continue;let c=e;while(!last&&c){last=c.n.door||null;c=c.prev}
        /* it seems to be at the corner it came round, sliding back to the real place as the turn straightens out */
        const f=e.first,df=hyp(f.x-t.start.x,f.z-t.start.z)||1e-6,turn=e.prev?1:clamp(this.#turn(t.start,f,q)/.6,0,1),d=Math.max(.6,len*(1-turn)+Math.max(df,.6)*turn);
        win={len,loss,cost,x:t.start.x+(f.x-t.start.x)/df*d,z:t.start.z+(f.z-t.start.z)/df*d,corner:{x:f.x,z:f.z},last,doors:links.filter(l=>l.o.span).map(l=>l.o),rest:v.len+(e.n.door?0:.5),seen:false}}
      if(win){/* each pitch takes the way that suits it best, so nothing jumps when one way takes over from another */for(const [len,loss] of ways){const far=20*Math.log10(len/win.len);for(let i=0;i<3;i++)win.loss[i]=Math.min(win.loss[i],loss[i]+far)}
        const a=this.#air(win.len);win.loss=win.loss.map((l,i)=>l+a[i])}return win}
    /* straight through whatever is in the way */
    wall(t,q){const a=t.start,s=this.see(a,q,true),p=this.push,loss=this.#air(s.len);if(!s.walls.length)return null;let whole=0;const met=new Set,was=[0,0,0];
      /* each thing in the way lets some through and some round its edge, whichever is more. So a wall comes in gradually as you step behind it */
      for(const w of s.walls){whole=Math.max(whole,w.w);const m=mat(w.mat).stop,k=w.k*(1+Math.min(1.5,Math.max(0,w.deep-.5)*.25)),o=w.by&&!met.has(w.by)?w.by:null,round=o?this.#bend(a,o,q):null;if(o)met.add(o);
        for(let i=0;i<3;i++){const v=m[i]*k*[1-.12*p,1+.1*p,1+.4*p][i],l=round?-10*Math.log10(10**(-v/10)+10**(-(round[i]+(o.loss?.[i]||0)+(w.more||0))/10)):v;loss[i]+=l-(1-(w.apart??1))*Math.min(l,was[i]);was[i]=l}}
      for(const d of s.doors)if(!met.has(d)){const l=this.#bend(a,d,q);for(let i=0;i<3;i++)loss[i]+=d.loss[i]+l[i]}
      for(const [e,l] of this.#brush(a,q))if(!met.has(e))for(let i=0;i<3;i++)loss[i]+=l[i];
      /* and what a thing barely in the way lets by has been counted already, as sound bending round it */
      const part=-20*Math.log10(Math.max(.001,whole));return{len:s.len,loss:loss.map(l=>Math.max(0,l+part)),x:q.x,z:q.z}}
    /* the sound of a whole room heard from outside it, coming out of its nearest opening */
    spill(t,room){let win=null;for(const d of this.doors){if(d.a!==room.id&&d.b!==room.id)continue;const r=this.route(t,d.at);if(!r)continue;const own=r.loss.map((l,i)=>l+(r.last===d||r.seen&&this.in(d.box,t.start.x,t.start.z)?0:0)),far=Math.max(.8,r.len),amp=Math.sqrt(d.w*d.high/(4*Math.PI))/far;const score=amp*db(own[1]);if(!win||score>win.score)win={score,amp,loss:own,x:r.x,z:r.z,len:r.len,door:d}}return win}
    /* Places that break the usual rules. Guards are fooled by them too */
    #strange(t,q,a){const e=t.start,p=this.push,d=hyp(q.x-e.x,q.z-e.z),more=[],near=(v,full,none)=>clamp((none-v)/(none-full),0,1),hush=(l,k)=>l.map((v,i)=>v+k[i]);
      /* still water, cold night air: past a few metres a voice hardly fades. carry: 1 a still night, 0 ordinary, -1 a hot day, when sound bends up and away */
      const c=a.home===a.here&&a.air?.seen?a.home.carry||0:0;if(c>0){const B=20-6*p;a.air.gain=d<B?d:B*Math.pow(d/B,1-c*(.5+.06*p));a.air.loss=a.air.loss.map((l,i)=>l*(1-.85*c))}else if(c<0)a.air.loss=hush(a.air.loss,[9,16,28].map(v=>-v*c*clamp((d-15)/50,0,1))),a.far*=db(-22*c*clamp((d-15)/50,0,1));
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
    arrive(t,q){q=this.#inside(q);const home=this.at(q.x,q.z),here=t.room,air=this.route(t,q),wall=air?.seen&&!air.loss.some(l=>l>20)?null:this.wall(t,q);let into=0;const rung=new Map;
      /* what gets into each room on the way: through a door comes some of the sound itself and some of the room before it, so a room two doors off rings less than the one next door */
      if(home!==here&&air){let cur=home,I=0;const D=air.doors.length?[...air.doors].reverse():[null];D.forEach((d,i)=>{I=i?this.leak(I,cur,d,hyp(d.at.x-q.x,d.at.z-q.z)):this.leak(1,home,d,air.rest);if(d&&(d.a===cur.id||d.b===cur.id))cur=this.byId[d.a===cur.id?d.b:d.a];rung.set(cur,I)});into=I}
      /* the further off a sound is, the more of the room's answer is already over when it reaches you (Barron and Lee 1988) */
      const long=air?.len||1,far=home!==here?1:here.open?Math.min(1,5/Math.max(1,long)):here.tank?1:here.long?here.long.gain(long):Math.exp(-6.91*long/343/here.T[1]);
      return this.#strange(t,q,{home,here,air,wall,into,far,rung})}
    /* how much of a sound that rings I in a room gets through one of its doors, for a sound this far from the door */
    leak(I,r,d,far){return Math.min(1,I,Math.sqrt((d?d.w*d.high:4)/(2*Math.PI))*Math.sqrt(1/Math.max(.8,far)**2+I*I*r.E[1]*.4))}
    /* one number for how much gets there, for guards. ref: how much an echoing room gives a sound away */
    level(t,q,rooms=.5){const a=this.arrive(t,q);let e=0,from=null;if(a.air){const g=(db(a.air.loss[1])/Math.max(.5,a.air.gain??a.air.len))**2;e+=g;from=a.air.corner||{x:q.x,z:q.z}}if(a.wall){const g=(db(a.wall.loss[1])/Math.max(.5,a.wall.len))**2;if(!a.air||g>e*2)from={x:q.x,z:q.z};e+=g}
      for(const m of a.more){const g=(db(m.loss[1])/Math.max(.5,m.gain))**2;if(g>e*2)from={x:m.x,z:m.z};e+=g}
      const k=rooms*rooms*db(25*Math.abs((t.start.under||0)-(q.under||0)))**2;if(a.home===a.here)e+=a.here.E[1]*a.far**2*k;else{e+=(a.into*db(Math.max(0,a.air?.loss[1]||0)))**2*a.here.E[1]*k;const s=this.spill(t,a.home);if(s)e+=(s.amp*db(s.loss[1]))**2*a.home.E[1]*k}
      return{e,from:from||{x:q.x,z:q.z},a}}
    /* the flat surface on each side of a pair of ears that sends back a first echo: the wall of the room, or something broad standing nearer. Distance, what it is made of, and where along it there is anything */
    sides(e){const r=this.at(e.x,e.z),box=!this.cover&&!r.round&&!r.dead&&this.in(r,e.x,e.z),O=[['x',-1],['x',1],['z',-1],['z',1]];if(!box||r.open)return null;
      return O.map(([ax,s])=>{const w=ax==='x'?'z':'x',at=r[ax][s<0?0:1];let o={ax,s,at,d:Math.max(.2,(at-e[ax])*s),lo:r[w][0],hi:r[w][1],mat:r.wall};
        for(const p of this.props){if(p.high<1.4||p[w][1]-p[w][0]<1.2||e[w]<p[w][0]||e[w]>p[w][1])continue;const f=p[ax][s<0?1:0],d=(f-e[ax])*s;if(d>.05&&d<o.d)o={ax,s,at:f,d,lo:p[w][0],hi:p[w][1],mat:p.mat,prop:p}}
        return o})}
    /* how much of each of them one sound can use: the place it would bounce has to be there, and in plain view of both. The edge of an opening is a blend a few tens of centimetres wide, as it is for real sound */
    bounce(sides,e,q){return sides.map(o=>{const {ax,s,at}=o,w=ax==='x'?'z':'x',a=(at-e[ax])*s,b=(at-q[ax])*s;if(b<=0||a<=0)return 0;const u=a/(a+b),c=e[w]+(q[w]-e[w])*u,m=.35,hit=(lo,hi)=>clamp((Math.min(c-lo,hi-c)+m)/(2*m),0,1);let k=o.prop?hit(o.lo,o.hi):1;
        if(!o.prop){for(const d of this.doors)if(d.across===w&&Math.abs(d.at[ax]-at)<=Math.abs(d.deep[1]-d.deep[0])/2+.3)k*=1-d.open*hit(d.span[0],d.span[1]);
          for(const r of this.rooms)if(r!==this.at(e.x,e.z)&&this.in(r,ax==='x'?at+s*.3:c,ax==='x'?c:at+s*.3))if(!this.doors.some(d=>d.a===r.id||d.b===r.id))k=0} /* rooms that run into each other have no wall there */
        if(k<.02)return 0;const P={[ax]:at-s*.06,[w]:clamp(c,o.lo+.05,o.hi-.05),y:EAR},hide=(x,y)=>this.props.some(p=>p!==o.prop&&this.#blocks(p,x,y));return hide(e,P)||hide(q,P)?0:k})}
    /* metres to the first surface on each side, looking through open doorways */
    around(x,z){const step=(dx,dz)=>{let d=0;const a={x,z};while(d<28){const n=d+.5;const s=this.see(a,{x:x+dx*n,z:z+dz*n});if(!s||s.doors.some(o=>o.open<.5))break;d=n}let lo=d,hi=d+.5;for(let i=0;i<8;i++){const m=(lo+hi)/2,s=this.see(a,{x:x+dx*m,z:z+dz*m});if(s&&!s.doors.some(o=>o.open<.5))lo=m;else hi=m}return Math.max(.3,lo)};return{left:step(-1,0),right:step(1,0),front:step(0,-1),back:step(0,1)}}
  }
  /* a steady note between two walls has loud and silent places, half a wavelength apart: hum {hz, along:'x' or 'z', from: where the wall is} */
  const hum=(h,p)=>h?Math.max(.05,Math.abs(Math.cos(2*Math.PI*h.hz/343*(p[h.along||'x']-(h.from||0))))):1;
  return{Space,materials,db,EAR,hum,OCT};
})();
globalThis.PBSpace=PBSpace;

const PBWorld=(()=>{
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
    patch=(key,u,v,much)=>{const all=lay(u/1.3,v/1.3,key);return PATCH.map((d,c)=>much*d*(.6*all+.8*lay(u/(1.3-.3*c),v/(1.3-.3*c),key+c+1)-.115*d))};
  const WAIT=.4,GAP=.2,BEND=[0,1.6],CLUMP=.45,PROUD=.6;
  const AGREE=[[63,.96],[125,.92],[250,.7],[500,.12],[1000,0]];
  const curve=(pts,f)=>{if(f<=pts[0][0])return pts[0][1];for(let i=1;i<pts.length;i++)if(f<=pts[i][0]){const [a,u]=pts[i-1],[b,v]=pts[i];return u+(v-u)*Math.log(f/a)/Math.log(b/a)}return pts.at(-1)[1]};
  /* inverse Fourier transform in place, 1024 points: two real signals at once, one in each part */
  const FN=1024,FC=new Float64Array(FN/2),FS=new Float64Array(FN/2),FW=new Float64Array(FN);for(let i=0;i<FN/2;i++){FC[i]=Math.cos(2*Math.PI*i/FN);FS[i]=Math.sin(2*Math.PI*i/FN)}for(let i=0;i<FN;i++)FW[i]=Math.sin(Math.PI*(i+.5)/FN);
  function wave(re,im){for(let i=1,j=0;i<FN;i++){let b=FN>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
    for(let m=2;m<=FN;m<<=1){const h=m>>1,s=FN/m;for(let i=0;i<FN;i+=m)for(let j=0;j<h;j++){const c=FC[j*s],q=FS[j*s],a=i+j,b=a+h,x=re[b]*c-im[b]*q,y=re[b]*q+im[b]*c;re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}}}
  /* Single-pass fused 6-stage alternating Schroeder allpass decorrelator: exact unit magnitude and identical L/R phase
     (preserves spectrum and IACC), keeps all delay lines in L1 cache, prevents comb-filtering between adjacent taps. */
  function decorrelate(src){
    const n=src.length,y=new Float32Array(n),g=.618;
    const d0=new Float32Array(37),d1=new Float32Array(71),d2=new Float32Array(113),d3=new Float32Array(173),d4=new Float32Array(251),d5=new Float32Array(353);
    let p0=0,p1=0,p2=0,p3=0,p4=0,p5=0;
    for(let i=0;i<n;i++){
      let v=src[i],u,w;
      u=d0[p0];w=v-g*u;v=g*w+u;d0[p0]=w;if(++p0===37)p0=0;
      u=d1[p1];w=v+g*u;v=-g*w+u;d1[p1]=w;if(++p1===71)p1=0;
      u=d2[p2];w=v-g*u;v=g*w+u;d2[p2]=w;if(++p2===113)p2=0;
      u=d3[p3];w=v+g*u;v=-g*w+u;d3[p3]=w;if(++p3===173)p3=0;
      u=d4[p4];w=v-g*u;v=g*w+u;d4[p4]=w;if(++p4===251)p4=0;
      u=d5[p5];w=v+g*u;v=-g*w+u;d5[p5]=w;if(++p5===353)p5=0;
      y[i]=v;
    }
    return y;
  }
  /* Synthesise one or more distance-indexed late-reverb buffers for a long enclosure from a single STFT wash,
     applying Picaut's 1D diffusion spatial kernel K(d, t + d/c) at each anchor distance. */
  function tunnelBuild(ctx,r,dists,norm){
    const sr=ctx.sampleRate,T=r.tone,lg=r.long,dMax=Math.max(...dists),pk=Math.max(0,(-1+Math.sqrt(1+4*lg.mu*dMax*dMax/lg.D))/(4*lg.mu)-dMax/343);
    const secs=Math.min(r.longest??9,Math.max(...r.T)*.8+.05+lg.w*pk),n=Math.ceil(secs*sr),maxOff=Math.round(dMax/343*sr),nW=n+maxOff;
    let seed=2166136261;for(const c of T.map(t=>t.toFixed(4)).join()+r.free)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;const rnd=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1};
    const bell=()=>{let u=0;for(let i=0;i<4;i++)u+=rnd();return u*.866};
    const X=r.x[1]-r.x[0],Z=r.z[1]-r.z[0],H=r.high,size=[X,H,Z],hard=['metal','tile','glass'].includes(r.wall);
    /* the same unevenness every other closed room has, see ring() */
    const own2=((q)=>()=>{q=(Math.imul(1664525,q)+1013904223)>>>0;return q/2147483648-1})((Math.round(r.V*7)*2654435761^Math.round(r.free*1000)*40503)>>>0);for(let i=0;i<4;i++)own2();
    const odd=()=>(own2()+own2()+own2()),char=1,all=odd(),first=PBSpace.OCT.map((o,i)=>char*clamp([.3,.3,.4,.5,.5,.8,1,1,1][i]*BEND[0]+BEND[1]*(.5*all+.85*odd()),-3.5,3.5)),clump=char*CLUMP*Math.exp(.35*odd()),proud=char*PROUD*Math.exp(.5*odd());
    const start=(r.real?.8:1.12*Math.exp(Math.min(.5,5*r.free/343/T[4])))*Math.sqrt(r.E[1]*13.8/(T[4]*sr)),lasts=f=>Math.exp(curve(PBSpace.OCT.map((o,i)=>[o,Math.log(T[i])]),f)),loud=f=>start*db(-curve(PBSpace.OCT.map((o,i)=>[o,r.out[i]]),f)),own=T[4];
    const join=r.V<150?Math.min(300,2000*Math.sqrt(T[3]/r.V)):0;
    const WL=new Float32Array(nW),WR=new Float32Array(nW),half=FN/2,amp=new Float64Array(half),keep=new Float64Array(half),same=new Float64Array(half),rest=new Float64Array(half),re=new Float64Array(FN),im=new Float64Array(FN),hump=new Float64Array(half),sink=new Float64Array(half);
    for(let k=1;k<half;k++){const f=k*sr/FN;amp[k]=loud(f)*Math.sqrt(.5/FN)*(join?1/Math.sqrt(1+(join/f)**8):1);keep[k]=Math.exp(-6.91*(half/sr)*(1/lasts(f)-1/own));hump[k]=curve(PBSpace.OCT.map((o,i)=>[o,first[i]]),f);sink[k]=Math.exp(-(half/sr)/Math.max(.012,.08*lasts(f)));same[k]=curve(AGREE,f);rest[k]=Math.sqrt(1-same[k]**2)}
    for(let at=-half;at<nW;at+=half){re.fill(0);im.fill(0);for(let k=1;k<half;k++){let g=amp[k];if(g<1e-9)continue;if(at>=0&&Math.abs(hump[k])>.02){g*=Math.pow(10,hump[k]/20);hump[k]*=sink[k]}const a=bell()*g,c=bell()*g,d=same[k]*a+rest[k]*bell()*g,e=same[k]*c+rest[k]*bell()*g;re[k]=a-e;im[k]=c+d;re[FN-k]=a+e;im[FN-k]=d-c;amp[k]*=keep[k]}
      wave(re,im);for(let i=Math.max(0,-at);i<FN&&at+i<nW;i++){WL[at+i]+=re[i]*FW[i];WR[at+i]+=im[i]*FW[i]}}
    for(let i=0;i<nW;i++){const e=Math.exp(-6.91*i/(own*sr));WL[i]*=e;WR[i]*=e}
    if(join){const S=2*(X*Z+X*H+Z*H),edge=4*(X+Z+H),ear=[.41,Math.min(.8,1.6/H),.37],src=[.23,Math.min(.7,1.1/H),.81],M=size.map(d=>Math.ceil(join*1.4*2*d/343)),boom=hard?1.5:1,few=Math.ceil(nW/8)+4,l=new Float64Array(few),h=new Float64Array(few);
      for(let i=0;i<=M[0];i++)for(let j=0;j<=M[1];j++)for(let k=0;k<=M[2];k++){const f=343/2*Math.hypot(i/X,j/H,k/Z);if(f<28||f>join*1.4)continue;const many=4*Math.PI*r.V*f*f/343**3+Math.PI*S*f/(2*343**2)+edge/(8*343);
        let shape=1;[i,j,k].forEach((m,a)=>{if(m)shape*=2*Math.cos(Math.PI*m*ear[a])*Math.cos(Math.PI*m*src[a])});
        const a=clamp(shape,-2.2,2.2)*2*loud(f)*boom/Math.sqrt(sr*many)/Math.sqrt(1+(f/join)**8),d=Math.exp(-6.91*8/(lasts(f)*sr)),w=2*Math.PI*f*8/sr,c=2*Math.cos(w)*d,turn=.25*rnd()*f/250;let y1=0,y2=-a*Math.sin(w)/d,z1=a*Math.sin(turn),z2=a*Math.sin(turn-w)/d;
        for(let q=0;q<few;q++){const y=c*y1-d*d*y2,z=c*z1-d*d*z2;l[q]+=y1;h[q]+=z1;y2=y1;y1=y;z2=z1;z1=z}}
      for(const [slow,out] of [[l,WL],[h,WR]])for(let q=0,i=0;q<few-3;q++){const p=q?slow[q-1]:0,a=slow[q],b=slow[q+1],e=slow[q+2];for(let j=0;j<8&&i<nW;j++,i++){const u=j/8;out[i]+=a+.5*u*(b-p+u*(2*p-5*a+4*b-e+u*(3*(a-b)+e-p)))}}}
    const pre=WAIT*clamp(r.free/343,.002,.05),early=Math.min(n,Math.ceil(sr*clamp(Math.sqrt(r.V)*.0022,.02,.16))),fadeLen=(.3-.15*lg.w)*n;
    const el=new Float64Array(early),eh=new Float64Array(early),el0=new Float64Array(early),eh0=new Float64Array(early);
    {const ear=[X*.41,Math.min(1.6,H*.6),Z*.37],src=[X*.62,Math.min(1.5,H*.55),Z*.66],far=early/sr*343,N=size.map(d=>Math.ceil(far/(2*d))),share=r.V/(4*Math.PI*343);
      for(let i=-N[0];i<=N[0];i++)for(let j=-N[1];j<=N[1];j++)for(let k=-N[2];k<=N[2];k++)for(let u=0;u<8;u++){const p=[i,j,k].map((m,a)=>2*m*size[a]+((u>>a)&1?-src[a]:src[a])-ear[a]),order=[i,j,k].reduce((o,m,a)=>o+Math.abs(2*m-((u>>a)&1)),0);if(order<3)continue;
        const d=Math.hypot(...p);if(d>far)continue;const t=d/343*sr,e=share/(d*d)*sr,side=p[0]/d,w=Math.max(20,sr*.0009*order),wide=Math.min(early,Math.ceil(t+w*5));
        for(let q=Math.ceil(t);q<wide;q++){const v=e/w*Math.exp(-(q-t)/w);el[q]+=v*(1-.6*side);eh[q]+=v*(1+.6*side)}}
      for(let i=0;i<early;i++){const u=i/sr/pre,rough=.75*(1-Math.exp(-u*u)),mix=(i/early)**2,fill=rough+(1-rough)*mix;el0[i]=Math.sqrt(fill+(1-fill)*Math.min(3,el[i]));eh0[i]=Math.sqrt(fill+(1-fill)*Math.min(3,eh[i]))}}
    const near=Math.min(X,Z),flat=r.flutter||0;let grain=null;if(flat){grain=new Float64Array(400);for(let j=0;j<400;j++)grain[j]=j?rnd():1.5}
    /* clumps, and the few echoes that stand out, the same at every distance so that nothing beats as one fades into the next */
    const cl=new Float32Array(n),cr=new Float32Array(n);{let u=0,w=0;const a=1-Math.exp(-2*Math.PI*90/sr),scale=clump/Math.sqrt(a/2)/2*.115*1.4;for(let i=0;i<n;i++){u+=a*(rnd()*1.732-u);w+=a*(u-w);cl[i]=cr[i]=Math.exp(scale*w)}
      for(let t=.006;t<.16;t+=.0011+.006*(1+rnd())*(1+t*12)){const i=Math.round(t*sr),w=Math.round(sr*(.0004+.0005*(1+rnd()))),g=proud*(1+rnd())*Math.exp(-t/.12),side=rnd();for(let j=-w;j<=w&&i+j<n;j++)if(i+j>0){const v=.5+.5*Math.cos(Math.PI*j/w);cl[i+j]*=1+g*v*(1-.7*side);cr[i+j]*=1+g*v*(1+.7*side)}}}
    const step=64,envN=Math.ceil(n/step)+2,env=new Float64Array(envN);
    const WL1=dists.length>1?decorrelate(WL):WL,WR1=dists.length>1?decorrelate(WR):WR;
    return dists.map((dist,idx)=>{
      const b=ctx.createBuffer(2,n,sr),L=b.getChannelData(0),R=b.getChannelData(1),off=Math.round(dist/343*sr),inv=norm?1/Math.max(1e-6,lg.gain(dist)):1;
      const sL=idx&1?WL1:WL,sR=idx&1?WR1:WR;
      for(let j=0;j<envN;j++){const i0=j*step;env[j]=Math.sqrt(lg.kernel(dist,(i0+off)/sr))*inv*Math.min(1,Math.max(0,(n-i0)/fadeLen))}
      for(let j=0,i=0;i<n;j++){let ke=env[j];const dk=(env[j+1]-ke)/step,end=Math.min(n,i+step);for(;i<end;i++,ke+=dk){L[i]=sL[i+off]*ke*cl[i];R[i]=sR[i+off]*ke*cr[i]}}
      for(let i=0;i<early;i++){L[i]*=el0[i];R[i]*=eh0[i]}
      if(flat){const gap=2*near/343*sr,ks=r.wall==='tile'||r.wall==='metal'?1:.8,sc=lg.gain(dist)*inv;
        for(let h=1;h*gap<n-400&&Math.pow(flat,h)>.002;h++){const i=Math.floor(h*gap),long=Math.min(80,5+h*2.5),t=h*gap/sr,gone=20*h*Math.log10(1/flat),dull=o=>PBSpace.OCT[o]/Math.pow(10,Math.max(0,60*t/T[o]-gone)/40),k=1-Math.exp(-2*Math.PI*Math.min(4500,dull(6),dull(7))/sr),a=.42*ks*sc*Math.pow(flat,h)/Math.sqrt(long*.35)/Math.sqrt(k);let l1=0,l2=0;for(let j=0;j<400;j++){l1+=k*(grain[j]*Math.exp(-j/long)-l1);l2+=k*(l1-l2);const y=a*l2;L[i+j]+=y*(h&1?1:.45);R[i+j]+=y*(h&1?.45:1)}}}
      return b;
    });
  }
  function tunnelRings(ctx,r){return tunnelBuild(ctx,r,r.long.stops,true)}
  function outdoorEarly(L,R,n,sr,X,Z,r,rnd){
    const o=r.outdoor;
    if(o.kind==='courtyard'){
      const pre=WAIT*clamp(Math.min(X,Z)/(2*343),.004,.04),early=Math.min(n,Math.ceil(sr*clamp(Math.sqrt(X*Z)*.005,.025,.14)));
      const l=new Float64Array(early),h=new Float64Array(early),ear=[X*.41,Z*.37],src=[X*.62,Z*.66],far=early/sr*343,nx=Math.ceil(far/(2*X)),nz=Math.ceil(far/(2*Z)),share=X*Z/(2*Math.PI*343),refl=1-o.wMid;
      for(let i=-nx;i<=nx;i++)for(let k=-nz;k<=nz;k++)for(let u=0;u<4;u++){
        const ord=Math.abs(2*i-(u&1))+Math.abs(2*k-((u>>1)&1));if(ord<1)continue;
        const dx=2*i*X+(u&1?-src[0]:src[0])-ear[0],dz=2*k*Z+((u>>1)&1?-src[1]:src[1])-ear[1],d=Math.hypot(dx,dz);if(d>far)continue;
        const t=d/343*sr,e=share/d*sr*Math.pow(refl,ord),side=dx/d,w=Math.max(24,sr*(.0012+.001*ord)),wide=Math.min(early,Math.ceil(t+w*5));
        for(let q=Math.ceil(t);q<wide;q++){const v=e/w*Math.exp(-(q-t)/w);l[q]+=v*(1-.6*side);h[q]+=v*(1+.6*side)}}
      for(let i=0;i<early;i++){const u=i/sr/pre,rg=(.55+.3*o.rough)*(1-Math.exp(-u*u)),mix=(i/early)**2,fill=rg+(1-rg)*mix;L[i]*=Math.sqrt(fill+(1-fill)*Math.min(8,l[i]));R[i]*=Math.sqrt(fill+(1-fill)*Math.min(8,h[i]))}}
    else if(o.kind==='street'){
      const W=o.W,pre=WAIT*clamp(W/(2*343),.004,.035),early=Math.min(n,Math.ceil(sr*clamp(W*.008,.025,.12)));
      const l=new Float64Array(early),h=new Float64Array(early),ear=W*.41,src=W*.59,far=early/sr*343,nw=Math.ceil(far/(2*W)),share=W/343*sr,refl=1-o.wMid;
      for(let i=-nw;i<=nw;i++)for(let u=0;u<2;u++){
        const ord=Math.abs(2*i-u);if(ord<1)continue;
        const dx=2*i*W+(u?-src:src)-ear,d=Math.max(.5,Math.abs(dx)+rnd()*.12*o.rough*W);if(d>far)continue;
        const t=d/343*sr,e=share*Math.pow(refl,ord),side=(dx>0?1:-1)*.55,w=Math.max(30,sr*(.002+.0018*ord)),wide=Math.min(early,Math.ceil(t+w*5));
        for(let q=Math.ceil(t);q<wide;q++){const v=e/w*Math.exp(-(q-t)/w);l[q]+=v*(1-side);h[q]+=v*(1+side)}}
      for(let i=0;i<early;i++){const u=i/sr/pre,rg=.75*(1-Math.exp(-u*u)),mix=(i/early)**2,fill=rg+(1-rg)*mix;L[i]*=Math.sqrt(fill+(1-fill)*Math.min(6,l[i]));R[i]*=Math.sqrt(fill+(1-fill)*Math.min(6,h[i]))}}
    else{ /* wood: Kaneko & Gamper (2021) discrete nearby cylindrical trunk echoes */
      const pre=WAIT*clamp(2*o.rMin/343,.003,.03),early=Math.min(n,Math.ceil(sr*clamp(o.rMin*.04,.03,.12)));
      const l=new Float64Array(early),h=new Float64Array(early),rMax=Math.min(40,early/sr*343/2),r0=Math.min(o.rMin,rMax*.8);
      const M=Math.min(240,Math.max(8,Math.round(o.N*Math.PI*(rMax*rMax-r0*r0)))),ePer=early/M;
      for(let k=0;k<M;k++){
        const u=(rnd()+1)*.5,rad=Math.sqrt(r0*r0+u*(rMax*rMax-r0*r0)),az=rnd()*Math.PI,side=Math.sin(az);
        const t=2*rad/343*sr,w=Math.max(18,sr*(.0008+.00004*rad)),wide=Math.min(early,Math.ceil(t+w*5));
        for(let q=Math.ceil(t);q<wide;q++){const v=ePer/w*Math.exp(-(q-t)/w);l[q]+=v*(1-.65*side);h[q]+=v*(1+.65*side)}}
      for(let i=0;i<early;i++){const u=i/sr/pre,rg=.65*(1-Math.exp(-u*u)),mix=(i/early)**2,fill=rg+(1-rg)*mix;L[i]*=Math.sqrt(fill+(1-fill)*Math.min(8,l[i]));R[i]*=Math.sqrt(fill+(1-fill)*Math.min(8,h[i]))}}}
  function outdoorDecay(L,R,n,sr,own,o){
    const inv=1/sr,env=new Float64Array(n);let sum=0;
    for(let i=0;i<n;i++){
      const t=i*inv,sp=o.kind==='street'?Math.pow(1+t/o.t0,-.25):o.kind==='wood'?1/Math.sqrt((1+t/o.t0)*(1+t/o.tv)):1;
      const e=Math.exp(-6.91*t/own)*sp*Math.min(1,(n-i)/(.3*n));env[i]=e;sum+=e*e}
    const norm=o.kind==='courtyard'||sum<=0?1:Math.sqrt((own*sr/13.8155)/sum);
    for(let i=0;i<n;i++){const e=env[i]*norm;L[i]*=e;R[i]*=e}}
  function ring(ctx,r,dist){
    if(r.long)return tunnelBuild(ctx,r,[dist??r.free],false)[0];
    const sr=ctx.sampleRate,T=r.tone,secs=Math.min(r.longest??9,Math.max(...r.T)*(r.outdoor?.95:.8)+(r.outdoor?.08:.05)),n=Math.ceil(secs*sr),b=ctx.createBuffer(2,n,sr),L=b.getChannelData(0),R=b.getChannelData(1);
    let seed=2166136261;for(const c of T.map(t=>t.toFixed(4)).join()+r.free)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;const rnd=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1};
    const bell=()=>{let u=0;for(let i=0;i<4;i++)u+=rnd();return u*.866}; /* near enough a bell curve, spread 1 */
    const X=r.x[1]-r.x[0],Z=r.z[1]-r.z[0],H=r.high,size=[X,H,Z],shut=!r.open&&!r.dead&&!r.tank,hard=['metal','tile','glass'].includes(r.wall);
    /* what makes this room itself and no other, worked out from its shape: how unevenly each pitch starts to fade, how clumped its echoes are, and how many stand out. Real rooms are never perfectly even, and an even one is heard as a machine */
    const own2=((q)=>()=>{q=(Math.imul(1664525,q)+1013904223)>>>0;return q/2147483648-1})((Math.round(r.V*7)*2654435761^Math.round(r.free*1000)*40503)>>>0);for(let i=0;i<4;i++)own2();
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
    if(shut){const l=new Float64Array(early),h=new Float64Array(early),ear=[X*.41,Math.min(1.6,H*.6),Z*.37],src=[X*.62,Math.min(1.5,H*.55),Z*.66],far=early/sr*343,N=size.map(d=>Math.ceil(far/(2*d))),share=r.V/(4*Math.PI*343);
      for(let i=-N[0];i<=N[0];i++)for(let j=-N[1];j<=N[1];j++)for(let k=-N[2];k<=N[2];k++)for(let u=0;u<8;u++){const p=[i,j,k].map((m,a)=>2*m*size[a]+((u>>a)&1?-src[a]:src[a])-ear[a]),order=[i,j,k].reduce((o,m,a)=>o+Math.abs(2*m-((u>>a)&1)),0);if(order<3)continue;
        const d=Math.hypot(...p);if(d>far)continue;const t=d/343*sr,e=share/(d*d)*sr,side=p[0]/d,w=Math.max(20,sr*.0009*order),wide=Math.min(early,Math.ceil(t+w*5));
        for(let q=Math.ceil(t);q<wide;q++){const v=e/w*Math.exp(-(q-t)/w);l[q]+=v*(1-.6*side);h[q]+=v*(1+.6*side)}}
      for(let i=0;i<early;i++){const u=i/sr/pre,rough=.75*(1-Math.exp(-u*u)),mix=(i/early)**2,fill=rough+(1-rough)*mix;L[i]*=Math.sqrt(fill+(1-fill)*Math.min(3,l[i]));R[i]*=Math.sqrt(fill+(1-fill)*Math.min(3,h[i]))}}
    else if(r.outdoor)outdoorEarly(L,R,n,sr,X,Z,r,rnd);
    else for(let i=0;i<early;i++){const on=clamp(i/sr/pre-.5,0,1);L[i]*=on;R[i]*=on}
    if(r.outdoor)outdoorDecay(L,R,n,sr,own,r.outdoor);
    else for(let i=0;i<n;i++){const e=Math.exp(-6.91*i/(own*sr))*Math.min(1,(n-i)/(.3*n));L[i]*=e;R[i]*=e}
    if(char){let u=0,w=0;const a=1-Math.exp(-2*Math.PI*90/sr),scale=clump/Math.sqrt(a/2)/2*.115*1.4;for(let i=0;i<n;i++){u+=a*(rnd()*1.732-u);w+=a*(u-w);const g=Math.exp(scale*w);L[i]*=g;R[i]*=g}
      /* and the few that stand out: a flat surface somewhere throws one back whole. Fewer and weaker as it goes on */
      for(let t=.006;t<.16;t+=.0011+.006*(1+rnd())*(1+t*12)){const i=Math.round(t*sr),w=Math.round(sr*(.0004+.0005*(1+rnd()))),g=proud*(1+rnd())*Math.exp(-t/.12),side=rnd();for(let j=-w;j<=w&&i+j<n;j++)if(i+j>0){const v=.5+.5*Math.cos(Math.PI*j/w);L[i+j]*=1+g*v*(1-.7*side);R[i+j]*=1+g*v*(1+.7*side)}}}
    /* a small room's own notes, each as loud as the wash it stands in for. Hard little rooms boom on them */
    if(join){const S=2*(X*Z+X*H+Z*H),edge=4*(X+Z+H),ear=[.41,Math.min(.8,1.6/H),.37],src=[.23,Math.min(.7,1.1/H),.81],M=size.map(d=>Math.ceil(join*1.4*2*d/343)),boom=hard?1.5:1,few=Math.ceil(n/8)+4,l=new Float64Array(few),h=new Float64Array(few); /* worked out at an eighth of the rate, then filled in: they are all low */
      for(let i=0;i<=M[0];i++)for(let j=0;j<=M[1];j++)for(let k=0;k<=M[2];k++){const f=343/2*Math.hypot(i/X,j/H,k/Z);if(f<28||f>join*1.4)continue;const many=4*Math.PI*r.V*f*f/343**3+Math.PI*S*f/(2*343**2)+edge/(8*343);
        let shape=1;[i,j,k].forEach((m,a)=>{if(m)shape*=2*Math.cos(Math.PI*m*ear[a])*Math.cos(Math.PI*m*src[a])});
        const a=clamp(shape,-2.2,2.2)*2*loud(f)*boom/Math.sqrt(sr*many)/Math.sqrt(1+(f/join)**8),d=Math.exp(-6.91*8/(lasts(f)*sr)),w=2*Math.PI*f*8/sr,c=2*Math.cos(w)*d,turn=.25*rnd()*f/250;let y1=0,y2=-a*Math.sin(w)/d,z1=a*Math.sin(turn),z2=a*Math.sin(turn-w)/d;
        for(let q=0;q<few;q++){const y=c*y1-d*d*y2,z=c*z1-d*d*z2;l[q]+=y1;h[q]+=z1;y2=y1;y1=y;z2=z1;z1=z}}
      for(const [slow,out] of [[l,L],[h,R]])for(let q=0,i=0;q<few-3;q++){const p=q?slow[q-1]:0,a=slow[q],b=slow[q+1],e=slow[q+2];for(let j=0;j<8&&i<n;j++,i++){const u=j/8;out[i]+=a+.5*u*(b-p+u*(2*p-5*a+4*b-e+u*(3*(a-b)+e-p)))}}}
    /* only where a place asks for it: a clap going back and forth between two hard walls, each pass duller and more blurred than the last. An even repeat is heard as a buzz on every voice and footstep, and the real corridors and stairs we have recordings of show none, so no room gets it by itself */
    const near=Math.min(X,Z),flat=r.flutter||0;
    if(flat){const gap=2*near/343*sr,ks=r.wall==='tile'||r.wall==='metal'?1:.8,grain=new Float64Array(400);for(let j=0;j<400;j++)grain[j]=j?rnd():1.5;
      for(let h=1;h*gap<n-400&&Math.pow(flat,h)>.002;h++){const i=Math.floor(h*gap),long=Math.min(80,5+h*2.5),t=h*gap/sr,gone=20*h*Math.log10(1/flat),dull=o=>PBSpace.OCT[o]/Math.pow(10,Math.max(0,60*t/T[o]-gone)/40),k=1-Math.exp(-2*Math.PI*Math.min(4500,dull(6),dull(7))/sr) /* no pitch outlasts what the room itself allows */,a=.42*ks*Math.pow(flat,h)/Math.sqrt(long*.35)/Math.sqrt(k);let l1=0,l2=0;for(let j=0;j<400;j++){l1+=k*(grain[j]*Math.exp(-j/long)-l1);l2+=k*(l1-l2);const y=a*l2;L[i+j]+=y*(h&1?1:.45);R[i+j]+=y*(h&1?.45:1)}}}
    return b}
  /* things that answer back with a sound of their own. Each is worked out once, for a clap of 1 at its mouth */
  function reply(ctx,a){const sr=ctx.sampleRate,pipe=a.kind==='pipe',far=pipe?2*(a.block??a.length??30)/343:2*(a.far??0)/343,secs=pipe?far*3+.35:a.kind==='stairs'?.3:far*2+.1,n=Math.ceil(secs*sr),b=ctx.createBuffer(1,n,sr),d=b.getChannelData(0);
    if(pipe){ /* treble comes back first and the bass trails after it, so a clap returns as a falling whistle */
      const fc=200/(a.wide??.8),back=a.block!=null?.8:.6;for(let e=1;e<4;e++){const T0=far*e,g=Math.pow(back,e-1);let ph=0,end=Math.min(n,Math.floor((T0*1.9+.12)*sr));for(let i=Math.ceil(T0*sr)+1;i<end;i++){const t=i/sr,q=1-(T0/t)**2,f=fc/Math.sqrt(Math.max(1e-9,q));if(f>9000){continue}ph+=2*Math.PI*f/sr;const slope=fc*Math.pow(q,-1.5)*T0*T0/(t*t*t),env=Math.min(1,(end-i)/(.12*sr))*Math.min(1,(9000-f)/2500);d[i]+=g*.75*Math.sqrt(slope)/sr*3.6*env*Math.pow(10,-.0306*Math.pow(f/4000,1.83)*343*t/20)*Math.sin(ph)}
        const j=Math.floor(T0*sr);for(let i=0;i<60&&j+i<n;i++)d[j+i]+=g*.07*Math.sin(Math.PI*(i+1)/61)}}
    else if(a.kind==='stairs'){ /* every step sends back its own little echo, further apart as they climb: a clap comes back as a chirp */
      let t=2*(a.steps0??0)/343+.004;const N=a.steps??70;for(let k=0;k<N;k++){const f=t*sr,i=Math.floor(f),u=f-i,g=.42*Math.sin(Math.PI*(k+1)/(N+1))**.5;for(const [o,w] of [[0,(1-u)],[1,u],[2,-(1-u)*.8],[3,-u*.8]])if(i+o<n)d[i+o]+=g*w;t+=(1.26+.86*k/N)/1000}}
    else{let lp=0;const j=Math.floor(far*sr);let s=9;for(let i=0;i<.05*sr&&j+i<n;i++){s=(Math.imul(1664525,s)+1013904223)>>>0;lp+=.35*((s/2147483648-1)*Math.exp(-i/(.007*sr))-lp);d[j+i]+=lp*.35+(i<3?.3:0)}}
    return b}
  class Answer{constructor(w,a){this.w=w;this.a=a;const c=w.ctx;this.bus=c.createGain();this.conv=c.createConvolver();this.conv.normalize=false;this.set({});this.bus.connect(this.conv);this.v=null;this.rest=0}
    set(o){Object.assign(this.a,o);this.conv.buffer=reply(this.w.ctx,this.a)}
    hear(){const w=this.w,a=this.a,r=w.space.route(w.tree,a),g=r&&r.len<(a.reach??25)?(a.g??1)*2/Math.max(1,r.len)*db(r.loss[0]):0;this.at=r;if(g>QUIET*3&&!this.v){this.v=w.voice();this.conv.connect(this.v.lp);w.aim(this.v,r,g,r.loss,.2,true,a.y)}else if(this.v){w.aim(this.v,r,g,r?.loss,.2,false,a.y);this.rest=g>QUIET*2?0:this.rest+1;if(this.rest>60){this.conv.disconnect();w.drop(this.v);this.v=null}}}
    end(){if(this.v)this.w.drop(this.v);setTimeout(()=>{this.bus.disconnect();this.conv.disconnect()},300)}}
  /* wind in a wire or over a bottle: a note made of noise. wire(ctx, 400) loops */
  function wire(ctx,hz=400,secs=6,sharp=40){const sr=ctx.sampleRate,n=Math.floor(secs*sr),b=ctx.createBuffer(1,n,sr),d=b.getChannelData(0);let s=5,y1=0,y2=0,top=0;const w=2*Math.PI*hz/sr,r=1-w/(2*sharp);for(let p=0;p<2;p++)for(let i=0;i<n;i++){s=(Math.imul(1664525,s)+1013904223)>>>0;const y=(s/2147483648-1)+2*r*Math.cos(w)*y1-r*r*y2;y2=y1;y1=y;if(p){d[i]=y;top=Math.max(top,Math.abs(y))}}const f=Math.floor(.3*sr);for(let i=0;i<f;i++)d[i]=d[i]*Math.sqrt(i/f)+d[n-f+i]*Math.sqrt(1-i/f);const o=ctx.createBuffer(1,n-f,sr),q=o.getChannelData(0);for(let i=0;i<n-f;i++)q[i]=d[i]/top*.7;return o}

  class Room{ /* one room's late sound: all round you when you are in it, out of its doorway when you are not */
    constructor(w,r){this.w=w;this.r=r;const c=w.ctx;this.here=c.createGain();this.here.gain.value=0;this.here.connect(w.late);this.door=null;this.on=false;
      if(r.tank){this.bus=c.createGain();this.conv=new AudioWorkletNode(c,'world-tank',{outputChannelCount:[2],channelCount:1,channelCountMode:'explicit',processorOptions:{T:r.T,E:r.E[1],size:r.free/343}});this.bus.connect(this.conv)}
      else if(r.long){this.conv=c.createGain();this.taps=tunnelRings(c,r).map(buf=>{const bus=c.createGain(),conv=c.createConvolver();conv.normalize=false;conv.buffer=buf;bus.connect(conv);return{bus,conv,on:false,last:-1e9}});this.bus=this.taps[0].bus}
      else{this.bus=c.createGain();this.conv=c.createConvolver();this.conv.normalize=false;this.conv.buffer=ring(c,r);this.bus.connect(this.conv)}}
    /* a room (and each distance tap inside a long room) nobody can hear costs nothing: unplugged once it has rung out */
    wake(on,tapBusy){
      if(this.taps){const turn=this.w.turn,tail=(Math.max(...this.r.T)+.5)*(this.w.fps||60);
        for(let i=0;i<this.taps.length;i++){const t=this.taps[i];if(tapBusy?.has(i))t.last=turn;const live=on&&turn-t.last<tail;if(live!==t.on){t.on=live;if(live)t.conv.connect(this.conv);else t.conv.disconnect(this.conv)}}}
      if(on===this.on)return;this.on=on;if(on)this.conv.connect(this.here);else this.conv.disconnect(this.here)}
    hear(share,spill){const w=this.w;w.glide(this.here.gain,share);const amp=spill?spill.amp*db(spill.loss[0])*(1-share):0;
      if(amp>QUIET*2&&!this.door){this.door=w.voice();this.conv.connect(this.door.lp)}
      if(this.door)w.aim(this.door,spill,amp,spill?.loss,.9),spill&&this.door.pan.width&&w.glide(this.door.pan.width,clamp(.9*Math.atan(spill.door.w/2/Math.max(.3,spill.len))/1.2,0,.9)) /* close to, an opening is all round one side of you; far off it is a point */,this.quiet=amp>QUIET*2?0:(this.quiet||0)+1;if(this.door&&this.quiet>60){w.drop(this.door);try{this.conv.disconnect(this.door.lp)}catch(e){}this.door=null}}
    end(){const {bus,conv,here}=this;conv.port?.postMessage(1);if(this.door)this.w.drop(this.door);const nodes=this.taps?[...this.taps.flatMap(t=>[t.bus,t.conv]),conv,here]:[bus,conv,here];setTimeout(()=>{for(const n of nodes)n.disconnect()},300)}
  }

  class Source{
    constructor(w,buffer,o){Object.assign(this,{x:0,y:1.2,z:0,g:1,ref:1,wet:1,echo:1,width:0,travel:0,delay:0,loud:0},o);this.w=w;this.ended=false;const c=w.ctx,b=this.node=buffer.connect?buffer:c.createBufferSource();this.level=c.createGain();this.level.gain.value=this.g;
      if(b.buffer===null){b.buffer=buffer;b.loop=!!o.loop;b.playbackRate.value=o.rate??1;b.onended=()=>this.end()}b.connect(this.level);this.sends=new Map;this.air=this.through=null;this.age=0;
      this.update(true);if(b.start)b.start(c.currentTime+this.delay,o.offset??(o.loop&&o.anywhere?Math.random()*buffer.duration:0));if(o.fade){this.level.gain.setValueAtTime(0,c.currentTime);this.level.gain.setTargetAtTime(this.g,c.currentTime,o.fade/3)}}
    /* a path of its own that arrives late: along a curved wall, or from a dome */
    extra(m,g,snap){const w=this.w,c=w.ctx;let v=this.extras?.get(m.key);if(!v){if(g*this.g<QUIET)return;v=w.voice();v.hp=c.createBiquadFilter();v.hp.type='highpass';v.hp.frequency.value=m.thin||20;v.d=c.createDelay(1);v.d.delayTime.value=m.late||0;this.level.connect(v.hp);v.hp.connect(v.d);v.d.connect(v.lp);if(m.again){v.loop=c.createDelay(2);v.loop.delayTime.value=m.again;v.keep=c.createGain();v.keep.gain.value=.42;v.d.connect(v.loop);v.loop.connect(v.keep);v.keep.connect(v.loop);v.keep.connect(v.lp)}(this.extras||=new Map).set(m.key,v);v.fresh=true}
      v.used=this.age;w.aim(v,m,g,m.loss,0,v.fresh||snap,this.y);if(!v.fresh)w.set(v.d.delayTime,m.late||0,false);v.fresh=false}
    volume(g,secs=.1){this.g=g;this.level.gain.setTargetAtTime(g,this.w.ctx.currentTime,Math.max(.005,secs/3))}
    ask(n,g){let s=this.asks?.get(n);if(!s){if(g<.03||this.loop&&!this.answered)return;s=this.w.ctx.createGain();s.gain.value=g;this.level.connect(s);s.connect(n.bus);(this.asks||=new Map).set(n,s);s.gain.want=g}else this.w.glide(s.gain,g)}
    send(room,g,gap=0,dist=0){let s=this.sends.get(room);const rm=this.w.room(room);if(!s){if(g<QUIET)return;s=this.w.ctx.createGain();s.wait=this.w.ctx.createDelay(.06);s.wait.delayTime.value=gap;s.wait.want=gap;s.gain.value=0;s.lp=this.w.ctx.createBiquadFilter();s.lp.type='lowpass';s.lp.Q.value=-3;s.lp.frequency.value=20000;this.level.connect(s.lp);s.lp.connect(s);s.connect(s.wait);if(rm.taps){s.taps=rm.taps.map(t=>{const k=this.w.ctx.createGain();k.gain.value=0;s.wait.connect(k);k.connect(t.bus);return k})}else s.wait.connect(rm.bus);this.sends.set(room,s);s.fresh=true}const snap=this.fresh||s.fresh&&this.age<2;if(snap){s.gain.value=g;s.gain.want=g;s.fresh=false}else this.w.glide(s.gain,g);if(s.taps){const [a,b,wa,wb]=room.long.mix(dist);for(let i=0;i<s.taps.length;i++){const v=i===a?wa:i===b?wb:0;if(snap){s.taps[i].gain.value=v;s.taps[i].gain.want=v}else this.w.glide(s.taps[i].gain,v)}}if(gap||s.wait.want)this.w.set(s.wait.delayTime,gap,this.fresh)}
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
    update(snap){if(this.ended)return;const w=this.w,f=this.follow;if(f){this.x=f.x;this.z=f.z}this.fresh=snap;this.age++;
      if(this.mine){const p=this.mine;if(!this.air){this.air=w.voice();this.level.connect(this.air.lp)}const n=this.air;w.set(n.pan.positionX,p.x,snap);w.set(n.pan.positionY,p.y,snap);w.set(n.pan.positionZ,p.z,snap);w.set(n.g.gain,1/Math.max(.5,Math.hypot(p.x,p.y,p.z)),snap);w.set(n.pan.echo,this.echo*w.sill,snap);this.bounce(n,w.ear);this.send(w.here,this.wet*(1+.7*w.push)*(w.here.long?w.here.long.gain(0):1),this.gap(w.here,0),0); /* you hear a room best by what it does to you */ for(const r of this.sends.keys())if(r!==w.here)this.send(r,0);for(const n of w.answers.values())this.ask(n,n.at?db(n.at.loss[1])/Math.max(1,n.at.len):0);return}
      const a=this.now=w.space.arrive(w.tree,this),loss=a.air&&[...a.air.loss];
      /* a voice turned away is quieter and duller, and more so when pushed. Not round a corner: there it is the corner they face, or not */
      const turned=loss?this.face():null;if(turned!=null){const to=a.air.corner&&!a.air.seen?a.air.corner:w.ear,m=mouth(to.x-this.x,(to===w.ear?w.ear.y??EAR:this.y)-this.y,to.z-this.z,turned);for(let i=0;i<3;i++)loss[i]+=Math.max(0,m[i])*(1+[0,.2,.3][i]*w.push)*(this.turned??1)}
      if(loss&&this.plain){loss[0]*=.7;loss[2]=Math.min(loss[2],loss[0]+15)}
      const near=len=>this.ref/Math.max(.45,this.ref*.35,len),still=hum(this.hum,w.ear),ga=a.air?near(a.air.gain??a.air.len)*db(loss[0])*still:0,gt=a.wall?near(a.wall.len)*db(a.wall.loss[0]):0;this.heard=Math.max(ga,gt)*this.g;
      this.air=this.way(this.air,a.air,ga,loss,this.echo*(a.home===a.here?1:.35),snap);if(this.air&&a.air)this.bounce(this.air,a.home===a.here&&a.air.seen?this:a.air);this.through=this.way(this.through,a.wall,gt>ga*.3?gt:0,a.wall?.loss,.12,snap&&!this.air);
      for(const m of a.more)this.extra(m,near(m.gain)*db(m.loss[0]),snap);if(this.extras)for(const [k,v] of this.extras)if(v.used!==this.age){w.glide(v.g.gain,0);if(this.age-v.used>40){this.extras.delete(k);this.level.disconnect(v.hp);w.drop(v)}}
      for(const n of w.answers.values())this.ask(n,n.v?1/Math.max(1,Math.hypot(this.x-n.a.x,this.z-n.a.z))*(a.home===w.space.at(n.a.x,n.a.z)?1:a.into*db(Math.max(0,a.air?.loss[1]||0)))*this.ref:0);
      const wet=this.wet*this.ref*a.far*still*db(26*Math.abs((this.under||0)-(w.ear.under||0)));const out=a.home===a.here||w.shares.get(a.home)>0||w.spill(a.home),dist=a.home===a.here?a.air?.len||0:0,off=d=>d?Math.hypot(d.at.x-w.ear.x,d.at.z-w.ear.z):0;this.send(a.home,out?wet:0,a.home===a.here?this.gap(a.home,dist):0,dist);const more=loss?wet*db(Math.max(0,Math.min(loss[0],loss[1]))):0,side=new Set([a.here,a.home]);
      const ring=(r,I,d)=>{this.send(r,more*I,0,off(d));const f=this.sends.get(r)?.lp;if(f)w.set(f.frequency,cutoff(loss),snap)};if(a.home!==a.here)ring(a.here,a.into,a.air?.last);
      /* standing in a doorway you hear the room on the other side too, so it has to be ringing already */
      for(const [r,d] of w.beside)if(!side.has(r)){side.add(r);ring(r,a.rung.get(r)??w.space.leak(a.home===a.here?1:a.into,a.here,d,a.air?a.air.len:99),d)} /* the room rings with what got through the door, not with what was said */
      const back=this.sends.get(a.home)?.lp;if(back)w.set(back.frequency,20000,snap);for(const r of this.sends.keys())if(!side.has(r))this.send(r,0)}
    way(v,at,g,loss,echo,snap){const w=this.w,on=g*this.g>QUIET*(v?.6:1)&&!this.cull;if(on&&!v){v=w.voice();v.g.gain.value=snap?g:0;this.level.connect(v.lp);v.new=true}if(!v)return null;if(!on){v.idle=(v.idle||0)+1;w.glide(v.g.gain,0);if(v.idle>30){this.level.disconnect(v.lp);w.drop(v);return null}return v}
      v.idle=0;const s=v.new;v.new=false;w.aim(v,at,g,loss,echo,s,this.y,snap);if(s){v.pan.width.value=this.width;v.pan.travel.value=this.travel}return v}
    stop(fade=.05){if(this.ended||this.going)return;this.going=true;const t=this.w.ctx.currentTime;this.level.gain.cancelScheduledValues(t);this.level.gain.setTargetAtTime(0,t,Math.max(.003,fade/4));if(this.node.stop)this.node.stop(t+Math.max(.02,fade*1.4));else setTimeout(()=>this.end(),fade*1500)}
    end(){if(this.ended)return;this.ended=true;this.w.sources.delete(this);for(const v of [this.air,this.through,...(this.extras?.values()||[])])if(v){if(v.loop)setTimeout(()=>{for(const n of [v.hp,v.d,v.loop,v.keep])n.disconnect()},1500);this.w.drop(v,v.loop?1500:0)}for(const s of this.asks?.values()||[])s.disconnect();for(const s of this.sends.values())try{s.disconnect();setTimeout(()=>{s.wait.disconnect();if(s.taps)for(const t of s.taps)t.disconnect()},100)}catch(e){}try{this.level.disconnect();this.node.disconnect()}catch(e){}this.onend?.()}
  }

  class World{
    constructor(ctx,{out=ctx.destination,flat=out,bank,push=1}={}){this.ctx=ctx;this.dest=out;this.flat=flat;this.bank=bank;this.push=push;this.out=ctx.createGain();this.out.connect(out);this.late=ctx.createBiquadFilter();this.late.type='lowpass';this.late.frequency.value=20000;this.late.Q.value=-3;this.late.connect(this.out);this.answers=new Map;this.sources=new Set;this.rooms=new Map;this.moving=new Map;this.voices=0;this.ear={x:0,z:0,h:0,y:EAR};this.space=new Space({},push);this.turn=0;this.spills=new Map;this.shares=new Map;this.beside=new Map;this.sill=1}
    /* go somewhere. Rooms are worked out now, so nothing is slow later */
    load(world){for(const s of [...this.sources])s.stop(.15);for(const r of this.rooms.values())r.end();for(const a of this.answers.values())a.end();this.answers.clear();this.rooms.clear();this.moving.clear();this.space=new Space(world,this.push);for(const r of this.space.rooms)this.room(r);for(const a of this.space.answers)this.answers.set(a.id,new Answer(this,a));if(world.listener)this.listener(world.listener.x,world.listener.z,world.listener.h??0);return this}
    /* how a room is heard from here, worked out once a frame. nothing if it is too faint to matter */
    spill(r){if(r===this.here)return null;let v=this.spills.get(r);if(v===undefined){v=this.space.spill(this.tree,r);if(v&&v.score*Math.sqrt(r.E[1])<QUIET*2)v=null;this.spills.set(r,v)}return v}
    room(r){let v=this.rooms.get(r);if(!v)this.rooms.set(r,v=new Room(this,r));return v}
    /* 0 as in life, 1 clearly more than life, 2 extreme. Everything follows, guards included */
    setPush(v){this.push=v;this.space.set(v);for(const [r,o] of this.rooms)if(o.taps)tunnelRings(this.ctx,r).forEach((b,i)=>o.taps[i].conv.buffer=b);else if(o.conv.buffer)o.conv.buffer=ring(this.ctx,r);this.listener(this.ear.x,this.ear.z,this.ear.h)}
    listener(x,z,h=this.ear.h){const e=this.ear,first=!this.tree;e.x=x;e.z=z;e.h=h;this.tree=this.space.from(e);if(this.here!==this.tree.room||this.tree!==this.was){this.spills.clear();this.was=this.tree}this.here=this.tree.room;if(first||e.h!==this.faced){this.faced=h;this.face(h)}return this.here}
    /* the three places that speak to pb3d itself, so another panner can stand in for it */
    face(h){PB3D.heading(this.ctx,h)}
    walls(o){PB3D.walls(this.ctx,o)}
    near(){return true}
    glide(p,v){this.set(p,v,false)}
    set(p,v,snap){if(!snap&&p.want!==undefined&&Math.abs(p.want-v)<=Math.abs(v)*.004+1e-5)return;const t=this.ctx.currentTime;if(snap||p.want===undefined){p.cancelScheduledValues(t);p.setValueAtTime(v,t)}else p.setTargetAtTime(v,t,.028);p.want=v}
    voice(){const c=this.ctx,lp=c.createBiquadFilter(),mid=c.createBiquadFilter(),g=c.createGain(),pan=PB3D.create(c);mid.type='highshelf';mid.frequency.value=600;if(!pan)throw new Error('Load the 3D sound first');lp.type='lowpass';lp.Q.value=-3;lp.frequency.value=20000;lp.connect(mid);mid.connect(g);g.connect(pan.input);pan.connect(this.out);this.voices++;return{lp,mid,g,pan}}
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
    hears(p,{from,loud=5,rooms=.5}){const t=this.space.from(p),v=this.space.level(t,from,rooms);let n=0;for(const s of this.sources)if(s.masks&&!s.going){const l=(s.loud||s.g*20)*hum(s.hum,p);n+=this.space.level(t,s,.9).e*l*l}
      const level=10*Math.log10(v.e*loud*loud+1e-9),noise=10*Math.log10(1+n);return{level,noise,heard:level>noise,from:v.from}}
    /* if the phone can't keep up, the audio clock falls behind the real one. Then the second echoes go and fewer sounds play at once */
    keepUp(){const c=this.ctx;if(this.light||!c.resume||c.startRendering)return;const t=performance.now()/1000,a=c.currentTime,m=this.clock;if(!m||c.state!=='running'||t-m.t>3||t-m.last>.25){this.clock={t,a,last:t,late:c.state==='running'?m?.late||0:0};return}m.last=t;
      if(t-m.t>=2){m.late=t-m.t-(a-m.a)>.06?m.late+1:0;m.t=t;m.a=a;if(m.late>=2)this.setLight(true)}}
    setLight(on){this.light=on;PB3D.echoes(this.ctx,on?6:18)}
    /* what is round the listener: the walls near by, and how much of the next room is already here */
    around(){const e=this.ear,sp=this.space,L=this.here;
      if(this.near()&&(this.turn%4===1||this.turn<3)){ /* the nearest surfaces, for the first echoes */
        const S=this.sides=sp.sides(e),a=S?{left:S[0].d,right:S[1].d,front:S[2].d,back:S[3].d}:sp.around(e.x,e.z),p=this.push,fl=sp.ground(e.x,e.z),k=.62+.17*p,none=L.open||L.dead;
        /* what a surface sends straight back: what it doesn't soak up, less what its roughness scatters. The scattered part is in the room's own sound */
        const give=(m,k)=>{const M=PBSpace.materials[m]||(typeof m==='object'&&m)||PBSpace.materials.stone,r=M.rough??.15;return (M.soak.length===9?[M.soak[2],M.soak[4],M.soak[6]]:M.soak).map((v,i)=>Math.sqrt(Math.max(0,1-Math.min(1,v+(L.full??.03)*.5))*(1-Math.min(.9,r*[.5,1,2][i])))*k)},zero=[0,0,0];
        const d=[a.left,a.right,a.front,a.back,Math.max(.4,L.high-e.y),e.y],w=[0,1,2,3].map(i=>none?zero:give(S?S[i].mat:L.wall,k)),v=[...d,...w.flat(),...(none?zero:give(L.roof??L.wall,k)),...(L.dead?zero:give(fl,.66))],key=v.map(x=>x.toFixed(2)).join();
        if(key!==this.box){this.box=key;this.walls(v)}}
      /* near an open doorway you begin to hear the next room as if you were in it */
      const share=new Map([[L,1]]),beside=this.beside=new Map;for(const d of sp.doors){const o=d.a===L.id?d.b:d.b===L.id?d.a:null;if(!o)continue;const n=d.across==='x'?'z':'x',away=Math.abs(e[n]-d.at[n]),side=Math.max(0,Math.abs(e[d.across]-d.at[d.across])-d.w*.3);const s=.5*d.open*clamp(1-Math.hypot(away,side*1.5)/1.1,0,1),r=sp.byId[o];if(s>0){beside.set(r,d);share.set(r,Math.max(share.get(r)||0,s));share.set(L,Math.min(share.get(L),1-s))}}
      this.shares=share;
      /* in the doorway itself there are no walls close on either side to send anything back. They come in over the first step into a room, so the echoes of a narrow place don't start all at once */
      this.sill=Math.max(.1,Math.min(1,2*share.get(L)-1))}
    /* play each room's late sound: here, through a doorway, or not at all */
    rings(busy,any,tapBusy){const L=this.here,share=this.shares;
      for(const [r,o] of this.rooms){if(busy.has(r))o.last=this.turn;const awake=!(this.light&&r!==L&&this.fps)&&o.last!==undefined&&this.turn-o.last<(Math.max(...r.T)+.5)*(this.fps||60);o.wake(awake||r===L&&any,tapBusy?.get(r));o.hear(Math.sqrt(share.get(r)||0),awake&&r!==L?this.spill(r):null)}}
    /* once a frame. dt in seconds */
    frame(dt=1/60){if(!this.tree)return;this.dt=Math.max(dt,1/250);this.count=(this.count||0)+1;this.keepUp();for(const [id,m] of this.moving){let o=m.d.open+m.rate*dt;if(!m.rate||(m.to-o)*m.rate<=0){o=m.to;this.moving.delete(id)}this.space.door(id,o);m.d.onmove?.(o)}
      const e=this.ear;this.listener(e.x,e.z,e.h);this.turn++;
      this.around();const busy=new Set,tapBusy=new Map;for(const s of this.sources)for(const [r,g] of s.sends)if(g.gain.want>0){busy.add(r);if(g.taps){let m=tapBusy.get(r);if(!m)tapBusy.set(r,m=new Set);for(let i=0;i<g.taps.length;i++)if(g.taps[i].gain.want>0)m.add(i)}}this.rings(busy,this.sources.size>0,tapBusy);
      /* far more sounds than a phone needs at once: the faintest give way */
      const MOST=this.light?12:22;if(this.sources.size>MOST){const l=[...this.sources].sort((a,b)=>(b.heard||0)-(a.heard||0));l.forEach((s,i)=>s.cull=i>=MOST&&!s.mine)}else for(const s of this.sources)s.cull=false;
      for(const a of this.answers.values())a.hear();
      let i=0;for(const s of this.sources)if(!s.done||s.x!==s.lx||s.z!==s.lz||(this.turn+i++)%3===0){s.update(false);s.done=true;s.lx=s.x;s.lz=s.z}}
  }
  /* start it up: await PBWorld.create(ctx,{out, flat, bank:name=>AudioBuffer, push}) */
  async function create(ctx,o={}){const u=new URL('world-worklet.js',base),add=async()=>{try{await ctx.audioWorklet.addModule(u)}catch(e){const r=await fetch(u);if(!r.ok)throw e;const b=URL.createObjectURL(new Blob([await r.text()],{type:'text/javascript'}));await ctx.audioWorklet.addModule(b);URL.revokeObjectURL(b)}};await Promise.all([PB3D.load(ctx,o.fit||{}),add()]);return new World(ctx,o)}
  return{create,World,ring,reply,wire,cutoff,version:'2.12'};
})();
globalThis.PBWorld=PBWorld;
