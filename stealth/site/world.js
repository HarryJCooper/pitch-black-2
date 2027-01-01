/* Pitch Black: Hush. The world: rooms, doors, how sound travels through them, and people who listen.
   No audio in this file, so whole levels can be played by a test in a second.
   Metres. North is -z. A heading of 0 faces north and grows clockwise. */
'use strict';
const W={};
{
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),hyp=Math.hypot;
/* How far one careful step can be heard, in metres, in a plain room with nothing else going on. */
const FLOORS={stone:7,grit:7.5,wet:10,metal:11,wood:7.5,tile:9,glass:16,soft:1.8,mud:2.6,deep:6,mesh:7};
/* What each kind of place is, and how high unless MADE says otherwise. */
const REV={dorm:{high:3.2},cell:{high:2.1},linen:{high:2.5},loft:{high:6},undercroft:{high:11},rubble:{high:1.9},hall:{high:6},stair:{high:5},tunnel:{high:2.6},cistern:{high:7},pipe:{high:2.2},
  tile:{high:3.2},cloth:{high:2.4},boiler:{high:4},nave:{high:18},chapel:{high:2.8},dome:{high:16},
  archive:{high:3.2},works:{high:7},marble:{high:8},street:{open:'street',high:9},lake:{open:true,carry:1},tank:{high:12,tank:true},dead:{high:4,dead:true}};
// How loud each room is with nobody in it, dB(A), measured from the game itself. The yard has its rain in `wet`.
const BED={"The undercroft/dorm":36,"The undercroft/lobby":30,"The undercroft/refectory":26,"The undercroft/servery":27,"The undercroft/kitchen":35,"The undercroft/scullery":38,"The undercroft/wash":29,"The undercroft/neck":31,"The undercroft/vault":35,"The undercroft/stores":30,"The undercroft/walk":35,"The undercroft/stairs":30,"Under the boards/landing":29,"Under the boards/press":35,"Under the boards/steps":26,"Under the boards/beds":38,"Under the boards/loft":33,"The yard/door":26,"The yard/porch":24,"The bell/porch":40,"The bell/nave":32,"The bell/vestry":32,"The long way out/step":34,"The long way out/drain":43,"The long way out/well":49,"The long way out/bore":44,"The long way out/shore":47,"Another bed/dorm":36};
/* Each room as it is built: how high, what the ceiling is made of, and what its walls soak up (250 Hz, 1 kHz, 4 kHz) and how rough they are. Written from pb3d/places-listener.json, where the furniture is too. Nothing sets how long or how loud a room rings: that comes out of this */
const MADE={"The undercroft/dorm":[3.2,"wood",[0.144,0.108,0.124],0.16],"The undercroft/lobby":[2.3,"wood",[0.105,0.083,0.098],0.12],"The undercroft/refectory":[5,"wood",[0.14,0.105,0.12],0.15],"The undercroft/servery":[3.6,"wood",[0.136,0.102,0.116],0.14],"The undercroft/kitchen":[3.2,"wood",[0.079,0.071,0.088],0.15],"The undercroft/scullery":[3.2,"wood",[0.07,0.057,0.07],0.1],"The undercroft/wash":[3.2,"plaster",[0.032,0.043,0.064],0.16],"The undercroft/neck":[2.1,"wood",[0.099,0.084,0.1],0.14],"The undercroft/vault":[6.5,"brick",[0.049,0.067,0.098],0.24],"The undercroft/stores":[3.2,"wood",[0.126,0.1,0.125],0.2],"The undercroft/walk":[6,"wood",[0.105,0.085,0.105],0.15],"The undercroft/stairs":[4,"wood",[0.136,0.102,0.116],0.14],"Under the boards/landing":[2.3,"wood",[0.132,0.099,0.112],0.13],"Under the boards/press":[2.5,"wood",[0.216,0.332,0.404],0.32],"Under the boards/steps":[4,"wood",[0.14,0.105,0.12],0.15],"Under the boards/beds":[3.6,"wood",[0.148,0.111,0.128],0.17],"Under the boards/loft":[2.1,"wood",[0.16,0.12,0.14],0.2],"The yard/door":[2.3,"wood",[0.09,0.076,0.096],0.14],"The yard/porch":[2.8,"wood",[0.103,0.087,0.115],0.2],"The bell/porch":[2.8,"wood",[0.14,0.105,0.12],0.15],"The bell/nave":[15,"wood",[0.077,0.066,0.087],0.16],"The bell/vestry":[2.1,"wood",[0.202,0.279,0.338],0.29],"The wool room/lobby":[2.3,"wood",[0.132,0.099,0.112],0.13],"The wool room/back":[2.3,"wood",[0.045,0.055,0.09],0.2],"The long way out/step":[2.1,"brick",[0.083,0.085,0.112],0.23],"The long way out/drain":[2.6,"brick",[0.09,0.156,0.21],0.3],"The long way out/well":[6,"brick",[0.09,0.156,0.21],0.3],"The long way out/bore":[2.6,"brick",[0.11,0.199,0.265],0.32],"Another bed/dorm":[3.2,"wood",[0.144,0.108,0.124],0.16]};
const MATS={rubble:{soak:[.2,.4,.55],stop:[2,14,40]},soft:'carpet',wet:'water',mud:'earth',paper:'books',iron:'metal',deep:'water',mesh:'cloth'};
/* What a thrown stone does when it lands. */
const RING={stone:15,grit:12,wet:9,metal:20,wood:15,tile:19,glass:22,soft:2.5,mud:3,deep:10,mesh:6};
let seed=1;
const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const rnd=(a,b)=>a+rand()*(b-a),pick=a=>a[Math.floor(rand()*a.length)];

class World{
  constructor(L,say=()=>0){
    this.L=L;this.t=0;this.rooms=L.rooms;this.doors=(L.doors||[]).map(d=>({open:true,w:1.6,kind:'gap',...d}));for(const d of this.doors){d.ajar=d.open?1:d.crack||0;d.tight=0;}
    for(const k in this.rooms)this.rooms[k].id=k;
    this.props=L.props||[];this.patches=L.patches||[];
    this.masks=[];this.guards=[];this.events=[];this.stones=0;this.boots=1;
    this.me={x:0,z:0,h:0,still:9,held:0,air:1,room:null};this.noiseLog=[];this.todo=[];
    this.voice=say;this.grid=null;
  }
  emit(type,o={}){this.events.push({type,...o});}
  // ---- space
  roomAt(x,z,near){
    const inR=r=>x>=r.x[0]-1e-6&&x<=r.x[1]+1e-6&&z>=r.z[0]-1e-6&&z<=r.z[1]+1e-6;
    if(near&&inR(this.rooms[near]))return near;
    for(const k in this.rooms)if(inR(this.rooms[k]))return k;
    return null;
  }
  floorAt(x,z,room=this.roomAt(x,z)){
    for(let i=this.patches.length-1;i>=0;i--){const p=this.patches[i];if(x>=p.x[0]&&x<=p.x[1]&&z>=p.z[0]&&z<=p.z[1])return p.floor;}
    return this.rooms[room]?.floor||'stone';
  }
  propAt(x,z,pad=0){return this.props.find(p=>!p.low&&x>p.x[0]-pad&&x<p.x[1]+pad&&z>p.z[0]-pad&&z<p.z[1]+pad);}
  doorGap(x,z,pad){ // inside an open doorway
    return this.doors.find(d=>(d.open||this.openers&&!d.locked)&&(d.dir==='ns'?Math.abs(x-d.x)<d.w/2-pad*.5&&Math.abs(z-d.z)<pad+.05:Math.abs(z-d.z)<d.w/2-pad*.5&&Math.abs(x-d.x)<pad+.05));
  }
  free(x,z,pad=.32){
    const k=this.roomAt(x,z);if(!k)return false;
    if(this.propAt(x,z,pad))return false;
    const r=this.rooms[k];
    if(r.round&&!this.doors.some(d=>(d.a===k||d.b===k)&&(d.dir==='ns'?Math.abs(x-d.x)<d.w/2-pad*.3&&Math.abs(z-d.z)<2:Math.abs(z-d.z)<d.w/2-pad*.3&&Math.abs(x-d.x)<2))){const X=(r.x[1]-r.x[0])/2,Z=(r.z[1]-r.z[0])/2;if(((x-r.x[0]-X)/(X-pad))**2+((z-r.z[0]-Z)/(Z-pad))**2>1)return false;}
    if(x>=r.x[0]+pad&&x<=r.x[1]-pad&&z>=r.z[0]+pad&&z<=r.z[1]-pad)return true;
    return !!this.doorGap(x,z,pad);
  }
  // Does a straight line between two points in one room meet something solid?
  blocked(a,b){
    for(const p of this.props){
      if(p.low)continue;
      let t0=0,t1=1,ok=true;
      for(const [o,d,lo,hi] of [[a.x,b.x-a.x,p.x[0],p.x[1]],[a.z,b.z-a.z,p.z[0],p.z[1]]]){
        if(Math.abs(d)<1e-9){if(o<lo||o>hi){ok=false;break;}}
        else{let u=(lo-o)/d,v=(hi-o)/d;if(u>v)[u,v]=[v,u];t0=Math.max(t0,u);t1=Math.min(t1,v);if(t0>t1){ok=false;break;}}
      }
      if(ok)return p;
    }
    return null;
  }
  /* This place as the acoustic world wants it: sizes, materials, openings. One description for your ears and for theirs. */
  scene(){
    const mat=m=>MATS[m]||m,rooms={};
    for(const k in this.rooms){const r=this.rooms[k],q=REV[r.rev];rooms[k]={wall:mat(r.wall),floor:mat(r.floor),flutter:0,...q,...r.air,x:[...r.x],z:[...r.z]};
      const o=rooms[k],own=MADE[(this.L.def?.title||'')+'/'+k];if(own){const w=o.wall;o.high=own[0];o.roof=own[1];o.wall={soak:own[2],rough:own[3],stop:w==='wood'?[6,13,27]:w==='cloth'?[1.5,5,12]:[12,25,44]};}if(r.round)o.round=true;const e=this.L.def&&this.L.def.title+'/'+k;if(e)rooms[k].echo=e;/* traced from what the room is made of, where we have it */}
    const L=this.L;
    return {rooms,doors:this.doors.map((d,i)=>({id:'d'+i,a:d.a,b:d.b,x:d.x,z:d.z,w:d.w,...(d.high?{high:d.high}:{}),kind:d.kind,open:d.kind==='curtain'?0:d.ajar,mat:d.kind==='curtain'?'cloth':mat(d.mat||'wood'),...(d.swing?{swing:d.swing,hinge:d.hinge||0}:{})})),
      props:this.props.map(p=>({x:p.x,z:p.z,mat:mat(p.mat),occ:p.occ,high:p.low?1:p.high||2.6})),patches:this.patches.map(p=>({x:p.x,z:p.z,floor:mat(p.floor)})),
      curves:L.curves||[],domes:L.domes||[],answers:L.answers||[],rule:L.rule||null,...(L.over?{stairs:[{x:L.over.x,z:L.over.foot,w:L.over.w,top:L.over.spot({x:L.over.x,z:L.over.head})}]}:{})};
  }
  get space(){ // the same sums with no sound, for everybody who listens
    const s=this._s||(this._s=new PBSpace.Space(this.scene(),0,0),this._o=this.doors.map(d=>d.ajar),this._s);
    this.doors.forEach((d,i)=>{if(d.kind!=='curtain'&&d.ajar!==this._o[i]&&(Math.abs(d.ajar-this._o[i])>.12||d.ajar===0||d.ajar===1)){this._o[i]=d.ajar;s.door('d'+i,d.ajar);}});return s;
  }
  // How much of a sound of 1 at a metre gets from one point to another, echoes and all.
  carries(q,p,rooms=.2){const s=this.space;return Math.sqrt(s.level(s.from(p),{x:q.x,z:q.z,under:q.under||0},rooms).e);}
  /* A room upstairs. The map is flat, so a floor above is a room further on: L.over says which, and spot(p) gives the point under it on the floor below, or the other way round.
     The stair doubles back, so the way on is over the room you came from. Its last few steps, from z: foot to z: head, are where one floor turns into the other. */
  climb(p){ // 0: below, 1: above
    const o=this.L.over;if(!o)return 0;const k=p.room||this.roomAt(p.x,p.z);return k===o.up?1:k===o.stair?clamp((o.foot-p.z)/(o.foot-o.head),0,1):0;}
  below(p){const n=this.climb(p),o=this.L.over;return n?{...o.spot(n<1?{x:p.x,z:o.head-.5}:p),storey:n}:{x:p.x,z:p.z,storey:0};} // where somebody is, as heard from downstairs
  boards(a,b,foot){ // between somebody upstairs and somebody down: the same sums whichever of them listens. Only a foot on the boards shakes them
    const up=this.climb(a)>this.climb(b),hi=up?a:b,lo=up?b:a,s=this.space,at=this.below(hi),e=Math.sqrt(s.level(s.from({x:lo.x,z:lo.z}),{...at,impact:up&&!!foot},.2).e);
    /* old boards on the same posts: a step downstairs creaks through to whoever stands over it, a few metres round. He only hears that while his own boots are still */return !up&&foot&&this.L.over.creak?Math.max(e,this.L.over.creak/Math.hypot(at.x-lo.x,at.z-lo.z,3)):e;}
  floors(a,b){const o=this.L.over;if(!o)return false;const A=this.climb(a),B=this.climb(b);return !A&&B>0||!B&&A>0;}
  // ---- being heard
  cover(at){ // how much louder noises hide a small one, at this pair of ears
    let m=0;for(const k of this.masks)if(k.level){const c=k.ref*this.carries(k,at,.8);m+=k.level*c/(c+1);}return m;
  }
  // Someone with their back to you hears a little less.
  back(at,g){return 1-.2*(1-Math.cos(Math.atan2(at.x-g.x,-(at.z-g.z))-(g.facing||0)));}
  reach(at,g,loud,kind){return loud*W.keen*(g.ears||1)*this.back(at,g)*(this.floors(at,g)?this.boards(at,g,kind!=='click')*(kind==='stone'?this.L.over.knock:1):this.carries(at,g))/(1+7*this.cover(g))/(this.wet(g)?1.8:1)*this.still(g);}
  /* The quieter the room, the further off you are heard: a small sound is lost once the room is about as loud. 36 is where people's ears were set. */
  still(g){if(g.prays)return 1;/* her own voice is what hides you, whatever the room */const b=BED[(this.L.def?.title||'')+'/'+(g.room||this.roomAt(g.x,g.z))];return b?clamp(10**((36-b)/20),.5,2):1;}
  wet(g){return !!this.L.rain&&!!REV[this.rooms[g.room||this.roomAt(g.x,g.z)]?.rev]?.open;} // rain in his ears // above 1: heard. The number says how clearly
  noise(x,z,loud,kind='step',o={}){
    const mine=x===this.me.x&&z===this.me.z,at={x,z,room:this.roomAt(x,z,this.me.room),under:mine?this.me.under||0:0};
    this.noiseLog.push({t:this.t,x,z,loud,kind});if(this.noiseLog.length>40)this.noiseLog.shift();
    for(const g of this.guards)if(!g.off&&g.id!==o.not)this.todo.push({g,at,loud,kind});
  }
  audible(loud){ // for the test player: would anyone hear this now?
    let m=0;for(const g of this.guards)if(!g.off&&!g.deaf)m=Math.max(m,this.reach(this.me,g,loud));return m;
  }
  /* Would somebody who walked to (to) from now on be heard on the way there, in the next (secs)? The guards go on with their rounds meanwhile. Above 1: yes. For the old man, who knows their rounds */
  ahead(to,secs=6,v=1.1){
    const m=this.me,on=(from,way,d)=>{let p=from;for(const q of way){const r=hyp(q.x-p.x,q.z-p.z);if(r>=d)return {x:p.x+(q.x-p.x)*d/r,z:p.z+(q.z-p.z)*d/r,f:Math.atan2(q.x-p.x,-(q.z-p.z))};d-=r;if(r>.01)p={x:q.x,z:q.z,f:Math.atan2(q.x-p.x,-(q.z-p.z))};}return p;};
    const mine=this.route(m,to),who=this.guards.filter(g=>!g.off&&!g.deaf).map(g=>{
      if(!['patrol','return'].includes(g.state)||g.state==='patrol'&&g.route.length<2)return {g,way:[],rest:secs};
      const w=g.way.length?g.way:this.route(g,g.route[g.i]),last=w.at(-1)||g;
      return {g,way:w,rest:g.pause>0?g.pause:0,then:g.state==='patrol'?this.route(last,g.route[(g.i+1)%g.route.length]):[]};});
    let most=0;
    for(let t=1.5;t<=secs;t+=1.5){const a=on(m,mine,v*t),at={x:a.x,z:a.z,room:this.roomAt(a.x,a.z,m.room),under:0},loud=this.stepLoud(a.x,a.z);
      for(const q of who){const g=q.g,l=q.way.reduce((n,p)=>(n.d+=hyp(p.x-n.x,p.z-n.z),n.x=p.x,n.z=p.z,n),{d:0,x:g.x,z:g.z}).d;const d=Math.max(0,t-q.rest)*g.speed;
        /* how long he stops at the next corner nobody knows, so it has to be all right if he is quick about it and if he is slow */
        for(const stop of d>l&&q.then?g.wait:[0]){const b=d<=l||!q.then?on(g,q.way,d):on(q.way.at(-1)||g,q.then,Math.max(0,d-l-stop*g.speed)),
        ear=Object.assign(Object.create(g),{x:b.x,z:b.z,facing:b.f??g.facing,room:this.roomAt(b.x,b.z,g.room)});most=Math.max(most,this.reach(at,ear,loud));if(most>1)return most;}}}
    return most;
  }
  stepLoud(x=this.me.x,z=this.me.z,hurry=false){return FLOORS[this.floorAt(x,z,this.me.room)]*this.boots*(hurry?1.8:1);}
  // ---- finding a way (for people who walk, and for the test player)
  cells(){
    if(this.grid)return this.grid;
    let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const k in this.rooms){const r=this.rooms[k];a=Math.min(a,r.x[0]);b=Math.max(b,r.x[1]);c=Math.min(c,r.z[0]);d=Math.max(d,r.z[1]);}
    const s=.5,nx=Math.ceil((b-a)/s)+1,nz=Math.ceil((d-c)/s)+1,f=new Uint8Array(nx*nz);
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)f[j*nx+i]=this.free(a+i*s,c+j*s,.34)?1:0;
    return this.grid={a,c,s,nx,nz,f};
  }
  line(a,b,pad=.34){const n=Math.ceil(hyp(b.x-a.x,b.z-a.z)/.2);for(let i=0;i<=n;i++)if(!this.free(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,pad))return false;return true;}
  route(from,to,cost){
    // Anyone can open a door, so a shut one is still a way through.
    this.openers=true;try{return this.route2(from,to,cost);}finally{this.openers=false;}
  }
  route2(from,to,cost){
    if(!cost&&this.line(from,to))return [{x:to.x,z:to.z}];
    const g=this.cells(),id=p=>{ // nearest free cell
      let bi=-1,bd=1e9;const ci=Math.round((p.x-g.a)/g.s),cj=Math.round((p.z-g.c)/g.s);
      for(let r=0;r<6&&bi<0;r++)for(let j=cj-r;j<=cj+r;j++)for(let i=ci-r;i<=ci+r;i++){if(i<0||j<0||i>=g.nx||j>=g.nz||!g.f[j*g.nx+i])continue;const d=hyp(g.a+i*g.s-p.x,g.c+j*g.s-p.z);if(d<bd){bd=d;bi=j*g.nx+i;}}
      return bi;};
    const A=id(from),B=id(to);if(A<0||B<0)return [];
    const D=new Float64Array(g.nx*g.nz).fill(1e9),P=new Int32Array(g.nx*g.nz).fill(-1),Q=[[0,A]];D[A]=0;
    const push=(c,n)=>{Q.push([c,n]);let i=Q.length-1;while(i){const p=(i-1)>>1;if(Q[p][0]<=Q[i][0])break;[Q[p],Q[i]]=[Q[i],Q[p]];i=p;}};
    const pop=()=>{const r=Q[0],l=Q.pop();if(Q.length){Q[0]=l;let i=0;for(;;){let m=i;for(const c of [2*i+1,2*i+2])if(c<Q.length&&Q[c][0]<Q[m][0])m=c;if(m===i)break;[Q[m],Q[i]]=[Q[i],Q[m]];i=m;}}return r;};
    while(Q.length){
      const [c,n]=pop();if(n===B)break;if(c>D[n]+1e-6)continue;
      const i=n%g.nx,j=(n-i)/g.nx;
      for(let dj=-1;dj<2;dj++)for(let di=-1;di<2;di++){
        if(!di&&!dj)continue;const a=i+di,b=j+dj,k=b*g.nx+a;if(a<0||b<0||a>=g.nx||b>=g.nz||!g.f[k])continue;
        if(di&&dj&&(!g.f[j*g.nx+a]||!g.f[b*g.nx+i]))continue;
        const w=(di&&dj?1.414:1)*(cost?cost(g.a+a*g.s,g.c+b*g.s):1),v=c+w;if(v<D[k]){D[k]=v;P[k]=n;push(v,k);}
      }
    }
    if(P[B]<0&&A!==B)return [];
    const pts=[{x:to.x,z:to.z}];for(let n=B;n!==A&&n>=0;n=P[n]){const i=n%g.nx;pts.push({x:g.a+i*g.s,z:g.c+(n-i)/g.nx*g.s});}
    pts.reverse();if(cost)return pts;
    const out=[];let at=from,i=0;
    while(i<pts.length){let j=Math.min(pts.length-1,i+24);while(j>i&&!this.line(at,pts[j]))j--;out.push(pts[j]);at=pts[j];i=j+1;}
    return out;
  }
  // ---- the player
  put(x,z,h=0){Object.assign(this.me,{x,z,h,still:9,held:0,air:1,under:0,room:this.roomAt(x,z)});}
  move(dt,walk,hurry){ // returns metres moved
    const m=this.me;if(!walk){m.still+=dt;return 0;}
    const v=(hurry?2.3:1.25)*(m.under?.95:1);let dx=Math.sin(m.h)*v*dt,dz=-Math.cos(m.h)*v*dt;
    // Near a doorway, drift to the middle of it, so nobody has to thread a needle by ear.
    for(const d of this.doors){
      if(!d.open)continue;const along=d.dir==='ns'?d.z-m.z:d.x-m.x,off=d.dir==='ns'?d.x-m.x:d.z-m.z,go=d.dir==='ns'?dz:dx;
      if(Math.abs(along)<2.2&&Math.abs(off)<d.w/2+.9&&go*along>0&&Math.abs(go)>v*dt*.6){const s=clamp(off,-1,1)*v*dt*.75;if(d.dir==='ns')dx+=s;else dz+=s;}
    }
    const ox=m.x,oz=m.z;
    if(this.free(m.x+dx,m.z+dz)){m.x+=dx;m.z+=dz;}
    else if(this.free(m.x+dx,m.z)&&Math.abs(dx)>v*dt*.3)m.x+=dx;
    else if(this.free(m.x,m.z+dz)&&Math.abs(dz)>v*dt*.3)m.z+=dz;
    else{ // caught on a corner: feel the way round it, if the way round is short
      const px=Math.cos(m.h)*v*dt*.7,pz=Math.sin(m.h)*v*dt*.7,ax=Math.sin(m.h)*.5,az=-Math.cos(m.h)*.5;
      for(let q=.15;q<.85;q+=.15){let hit=0;for(const s of [1,-1]){const cx=Math.cos(m.h)*q*s,cz=Math.sin(m.h)*q*s;if(this.free(m.x+cx+ax,m.z+cz+az)&&this.free(m.x+cx,m.z+cz)&&this.free(m.x+px*s,m.z+pz*s)){m.x+=px*s;m.z+=pz*s;hit=1;break;}}if(hit)break;}
    }
    const got=hyp(m.x-ox,m.z-oz);
    m.room=this.roomAt(m.x,m.z,m.room);m.still=got>1e-4?0:m.still+dt;
    return got;
  }
  // How long this place rings, in seconds, as the acoustic world works it out.
  rings(room){return this.space.rooms.find(r=>r.id===room)?.tone?.[4]||0;}
  // A shut door right in front of you, close enough to lean on.
  leaning(){const m=this.me,X=Math.sin(m.h),Z=-Math.cos(m.h);return this.doors.find(d=>{if(d.kind!=='door'||d.locked||d.open||d.a!==m.room&&d.b!==m.room)return false;const ns=d.dir==='ns',on=ns?d.z-m.z:d.x-m.x,off=ns?d.x-m.x:d.z-m.z;return Math.abs(on)<.8&&Math.abs(off)<d.w/2+.2&&(ns?Z:X)*on>0&&Math.abs(ns?Z:X)>.6;});}
  update(dt){
    this.t+=dt;for(const d of this.doors)if(d.open&&d.ajar<1)d.ajar=Math.min(1,d.ajar+dt*.5);for(const k of this.masks)k.update?.(dt,this);
    // One pair of ears a frame: working out what reaches somebody across a big echoing room is not quick on a phone.
    for(let n=this.todo.length>6?3:1;n>0&&this.todo.length;n--){const {g,at,loud,kind}=this.todo.shift();if(g.off)continue;const s=this.reach(at,g,loud,kind);if(s>1)g.hear({x:at.x,z:at.z,room:at.room,s,kind});}
    for(const g of this.guards)if(!g.off)g.update(dt);
  }
}

/* Someone who can't see either. They walk, stop, listen, go to a sound, and give up. */
class Guard{
  constructor(w,o){Object.assign(this,{ears:1,speed:1.05,who:'brute',route:[],wait:[1.5,3],state:'patrol',i:0,sus:0,pause:0,stride:.74,step:0,want:null,way:[],facing:0,lines:true,calm:0},o);
    this.w=w;this.home={x:this.x,z:this.z,i:this.i};this.room=w.roomAt(this.x,this.z);}
  reset(){Object.assign(this,{x:this.home.x,z:this.home.z,i:this.home.i,state:this.route.length>1?'patrol':'post',sus:0,pause:0,way:[],want:null,off:this.startOff||false});this.room=this.w.roomAt(this.x,this.z);}
  say(kind,o){this.w.emit('bark',{guard:this,kind,...o});}
  hear(n){
    if(this.deaf||this.state==='caught')return;
    const w=this.w,d=hyp(n.x-this.x,n.z-this.z);
    if(this.onHear?.(n)===true)return;
    // A sound tells them roughly where, and less exactly the further off and the more the room rings.
    const blur=n.kind==='stone'?clamp(w.rings(w.roomAt(n.x,n.z))*.35,.2,2): // where a place rings, a stone is hard to place
      clamp(d*.09*(w.rooms[this.room]?.rev==='nave'||w.rooms[this.room]?.rev==='dome'?1.8:1),0,2.5);
    const at={x:n.x+rnd(-blur,blur),z:n.z+rnd(-blur,blur)};
    if(n.kind==='stone'||n.kind==='decoy'){this.sus=Math.min(this.sus,.4);this.go('search',n.kind==='stone'?at:{x:n.x,z:n.z},n.kind);return;}
    if(d<2.1&&this.state!=='patrol'&&this.state!=='post'&&this.state!=='return'){this.state='caught';w.emit('caught',{guard:this});return;}
    if(d<1.15){this.state='caught';w.emit('caught',{guard:this});return;}
    this.sus+=.30*Math.min(n.s,2.6);this.calm=0;
    if(this.state==='search'){if(this.why!=='stone')this.redirect(at);else if(n.s>1.6)this.redirect(at),this.why='step';}
    else if(this.state==='alert'){if(this.timer<this.grace)return;this.go('search',at,'step');}
    else if(this.sus>=.6){this.state='alert';this.timer=0;this.grace=.75;this.want=at;this.way=[];w.emit('stop',{guard:this});this.say('huh');this.face(at);}
  }
  face(p){this.facing=Math.atan2(p.x-this.x,-(p.z-this.z));}
  // Never aim exactly at someone standing still: pass beside them instead.
  beside(p){const m=this.w.me,d=hyp(p.x-m.x,p.z-m.z);if(d>.95)return p;
    for(let k=0;k<8;k++){const a=rnd(0,6.28),q={x:m.x+Math.cos(a)*1.05,z:m.z+Math.sin(a)*1.05};if(this.w.free(q.x,q.z,.25))return q;}return p;}
  redirect(p){this.want=this.beside(p);this.way=this.w.route(this,this.want);}
  go(state,p,why){this.state=state;this.why=why;this.timer=0;this.react=why==='step'?.2:.45;this.redirect(p);this.w.emit('turn',{guard:this});if(why!=='step')this.say('stone');}
  travel(dt,v){
    const w=this.w,m=w.me;let p=this.way[0];if(!p)return true;
    let dx=p.x-this.x,dz=p.z-this.z,d=hyp(dx,dz);
    if(d<.22){this.way.shift();return !this.way.length;}
    let nx=dx/d*v*dt,nz=dz/d*v*dt;
    // Walk round a silent body without knowing it is there.
    const ex=this.x-m.x,ez=this.z-m.z,ed=hyp(ex,ez);
    if(ed<1.25&&!w.ghost){const side=(dx*ez-dz*ex)>0?1:-1,push=(1.25-ed)*1.6*v*dt;let sx=-dz/d*side*push,sz=dx/d*side*push;if((sx*ex+sz*ez)<0){sx=-sx;sz=-sz;}if(w.free(this.x+nx+sx,this.z+nz+sz,.2)){nx+=sx;nz+=sz;}}
    const sd=w.doors.find(q=>!q.open&&!q.locked&&hyp(q.x-this.x,q.z-this.z)<.9);
    if(sd&&!w.free(this.x+nx*4,this.z+nz*4,.12)){sd.open=true;sd.ajar=.4;w.emit('door',{guard:this,door:sd});this.react=.5;return false;}
    if(w.free(this.x+nx,this.z+nz,.12)){this.x+=nx;this.z+=nz;}else if(w.free(this.x+nx,this.z,.12))this.x+=nx;else if(w.free(this.x,this.z+nz,.12))this.z+=nz;else{this.jam=(this.jam||0)+dt;if(this.jam>1){this.jam=0;this.way.shift();}}
    this.facing=Math.atan2(nx,-nz);this.room=w.roomAt(this.x,this.z,this.room);
    this.step-=v*dt;if(this.step<=0){this.step=this.stride*(v>1.5?1.15:1)*rnd(.95,1.05);w.emit('boot',{guard:this,floor:w.floorAt(this.x,this.z,this.room),fast:v>1.5});}
    return false;
  }
  update(dt){
    const w=this.w,m=w.me;this.sus=Math.max(0,this.sus-dt*.11);
    if(this.brain&&this.brain(dt)===true)return;
    if(!w.ghost&&!this.kind_ghost&&m.still<.05&&!m.under&&hyp(m.x-this.x,m.z-this.z)<.6&&this.state!=='caught'){this.state='caught';w.emit('caught',{guard:this});return;}
    if(this.state==='caught')return;
    if(this.state==='alert'){
      this.timer+=dt;
      if(this.timer>2.8){ // go and look, or let it go
        if(this.sus>.85&&this.want)this.go('search',this.want,'step');else{this.say('no');this.back();}}
      return;
    }
    if(this.state==='search'){
      if(this.react>0){this.react-=dt;return;}
      if(this.way.length){
        if((this.stallT=(this.stallT??0)+dt)>3){ // no nearer after three seconds, with somebody silent in the doorway perhaps: he gives it up
          const got=this.stall?hyp(this.x-this.stall.x,this.z-this.stall.z):9;this.stallT=0;this.stall={x:this.x,z:this.z};if(got<.4){this.stall=null;this.way=[];this.timer=2;return;}}
        if(this.travel(dt,this.why==='step'?1.75:1.6))this.timer=0;return;}
      this.stall=null;this.stallT=0;
      if(!this.timer&&hyp(m.x-this.x,m.z-this.z)<2.2&&this.why==='step')this.say('near');
      this.timer+=dt;if(this.timer>(this.why==='step'?3.4:4.6)){if(hyp(m.x-this.x,m.z-this.z)>1||this.why!=='step')this.say('no');this.back();}
      return;
    }
    if(this.state==='return'){if(this.travel(dt,this.speed)){this.state=this.route.length>1?'patrol':'post';this.pause=.5;}return;}
    // Someone on a post looks one way, then the other. With his back to you he hears less, and you can hear that it is his back.
    if(this.looks&&this.state==='post'){if((this.lookT=(this.lookT??rnd(1,3))-dt)<0){this.lookT=rnd(4.5,7);this.lookI=((this.lookI??0)+1)%this.looks.length;w.emit('turn',{guard:this,soft:true});}
      const a=this.looks[this.lookI??0]-this.facing;this.facing+=clamp(Math.atan2(Math.sin(a),Math.cos(a)),-dt*3,dt*3);return;}
    if(this.route.length>1){
      if(this.pause>0){this.pause-=dt;return;}
      if(!this.way.length){const p=this.route[this.i];this.way=w.route(this,p);if(!this.way.length)this.i=(this.i+1)%this.route.length;}
      if(this.travel(dt,this.speed)){this.i=(this.i+1)%this.route.length;this.pause=rnd(...this.wait);w.emit('turn',{guard:this,soft:true});}
    }
  }
  back(){this.state='return';this.sus=.15;const p=this.route.length>1?this.route[this.i]:this.home;this.way=w_route(this,p);}
}
const w_route=(g,p)=>g.w.route(g,p);
Object.assign(W,{keen:1.2,World,Guard,FLOORS,REV,RING,clamp,hyp,rnd,pick,rand,seed:s=>{seed=s>>>0;}});
}
if(typeof module!=='undefined')module.exports=W;
