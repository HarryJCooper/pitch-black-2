/* Pitch Black: Hush. The world: rooms, doors, how sound travels through them, and people who listen.
   No audio in this file, so whole levels can be played by a test in a second.
   Metres. North is -z. A heading of 0 faces north and grows clockwise. */
'use strict';
const W={};
{
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),hyp=Math.hypot;
/* How far one careful step can be heard, in metres, in a plain room with nothing else going on. */
const FLOORS={stone:7,grit:7.5,wet:10,metal:11,wood:7.5,tile:9,glass:16,soft:1.8,mud:2.6};
/* A live room carries a sound further than a dead one. */
const CARRY={rubble:.7,hall:1.1,tunnel:1.25,cistern:1.3,pipe:1.3,stair:1,tile:1.3,cloth:.4,boiler:.8,nave:1.3,chapel:.6,dome:1.2,archive:.75,works:1,marble:1.35,street:.8};
/* What a thrown stone does when it lands. */
const RING={stone:15,grit:12,wet:9,metal:20,wood:15,tile:19,glass:22,soft:2.5,mud:3};
let seed=1;
const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const rnd=(a,b)=>a+rand()*(b-a),pick=a=>a[Math.floor(rand()*a.length)];

class World{
  constructor(L,say=()=>0){
    this.L=L;this.t=0;this.rooms=L.rooms;this.doors=(L.doors||[]).map(d=>({open:true,w:1.6,kind:'gap',...d}));
    for(const k in this.rooms)this.rooms[k].id=k;
    this.props=L.props||[];this.patches=L.patches||[];
    this.masks=[];this.guards=[];this.events=[];this.stones=0;this.boots=1;
    this.me={x:0,z:0,h:0,still:9,held:0,air:1,room:null};this.noiseLog=[];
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
  /* The way a sound really takes: round corners and through doors. The listener hears it come from
     the last opening, duller for every corner, and much duller through anything shut. */
  path(S,L){
    const sr=S.room||this.roomAt(S.x,S.z)||Object.keys(this.rooms)[0],lr=L.room||this.roomAt(L.x,L.z)||sr;
    if(sr===lr){
      const d=hyp(S.x-L.x,S.z-L.z),b=this.blocked(S,L);
      return {d:d*(b?1.15:1),x:S.x,z:S.z,occ:b?(b.occ??.62):0,shut:0,same:true,door:null};
    }
    let best=null;
    const walk=(room,seen,list,len)=>{
      if(best&&len>best.cost)return;
      for(const d of this.doors){
        const next=d.a===room?d.b:d.b===room?d.a:null;if(!next||seen.includes(next))continue;
        const from=list.length?list.at(-1):S,l=len+hyp(d.x-from.x,d.z-from.z)+(d.open?0:d.kind==='curtain'?4:14);
        if(next===lr){const c=l+hyp(L.x-d.x,L.z-d.z);if(!best||c<best.cost)best={cost:c,list:[...list,d]};}
        else if(seen.length<4)walk(next,[...seen,next],[...list,d],l);
      }
    };
    walk(sr,[sr],[],0);
    if(!best)return {d:60,x:S.x,z:S.z,occ:1,shut:2,same:false,door:null};
    // from the listener back to the source, pull the line tight through each gap
    const list=[...best.list].reverse();let at=L,d=0,occ=0,shut=0,first=null,prev=null;
    for(let i=0;i<list.length;i++){
      const g=list[i],to=list[i+1]||S;let px=g.x,pz=g.z;const half=g.w/2*.85;
      if(g.dir==='ns'){const k=(to.z-at.z)||1e-6,u=at.x+(to.x-at.x)*(g.z-at.z)/k;px=clamp(u,g.x-half,g.x+half);if((to.z-g.z)*(at.z-g.z)>0)px=clamp((to.x+at.x)/2,g.x-half,g.x+half);}
      else{const k=(to.x-at.x)||1e-6,u=at.z+(to.z-at.z)*(g.x-at.x)/k;pz=clamp(u,g.z-half,g.z+half);if((to.x-g.x)*(at.x-g.x)>0)pz=clamp((to.z+at.z)/2,g.z-half,g.z+half);}
      const p={x:px,z:pz};first??=p;
      const ax=px-at.x,az=pz-at.z,bx=to.x-px,bz=to.z-pz,al=hyp(ax,az),bl=hyp(bx,bz);
      const turn=al>.05&&bl>.05?Math.acos(clamp((ax*bx+az*bz)/(al*bl),-1,1)):0;
      occ=1-(1-occ)*(1-clamp(turn/1.5,0,1)*.62)*(1-.10);
      if(!g.open){if(g.kind==='curtain')occ=1-(1-occ)*.5;else{shut++;occ=1-(1-occ)*.12;}}
      d+=al;at=p;prev=g;
    }
    d+=hyp(S.x-at.x,S.z-at.z);
    if(sr!==lr){const b=this.blocked(S,at)||this.blocked(first,L);if(b)occ=1-(1-occ)*.6;}
    // point towards the opening, at the full length of the path
    const fx=first.x-L.x,fz=first.z-L.z,fl=hyp(fx,fz)||.01,straight=occ<.16&&!shut;
    const k=Math.max(d,.5)/fl;
    return {d,x:straight?S.x:L.x+fx*k,z:straight?S.z:L.z+fz*k,occ,shut,same:false,door:list[0]};
  }
  // ---- being heard
  cover(at){ // how much louder noises hide a small one, at this pair of ears
    let m=0;
    for(const k of this.masks){if(!k.level)continue;const p=this.path(k,at);m+=k.level*k.ref/(k.ref+p.d*(1+1.2*p.occ));}
    return m;
  }
  reach(at,g,loud){ // above 1: heard. The number says how clearly
    const p=this.path(at,g),far=Math.max(.4,p.d*(1+1.5*p.occ)*(p.shut?2.2:1));
    return loud*(CARRY[this.rooms[at.room||this.roomAt(at.x,at.z)]?.rev]||1)*(g.ears||1)/(1+7*this.cover(g))/far;
  }
  noise(x,z,loud,kind='step',o={}){
    const at={x,z,room:this.roomAt(x,z,this.me.room)};
    this.noiseLog.push({t:this.t,x,z,loud,kind});if(this.noiseLog.length>40)this.noiseLog.shift();
    for(const g of this.guards){if(g.off||g.id===o.not)continue;const s=this.reach(at,g,loud);if(s>1)g.hear({x,z,room:at.room,s,kind});}
  }
  audible(loud){ // for the test player: would anyone hear this now?
    let m=0;for(const g of this.guards)if(!g.off)m=Math.max(m,this.reach(this.me,g,loud));return m;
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
    const D=new Float32Array(g.nx*g.nz).fill(1e9),P=new Int32Array(g.nx*g.nz).fill(-1),Q=[[0,A]];D[A]=0;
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
  put(x,z,h=0){Object.assign(this.me,{x,z,h,still:9,held:0,air:1,room:this.roomAt(x,z)});}
  move(dt,walk,hurry){ // returns metres moved
    const m=this.me;if(!walk){m.still+=dt;return 0;}
    const v=hurry?2.3:1.25;let dx=Math.sin(m.h)*v*dt,dz=-Math.cos(m.h)*v*dt;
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
  update(dt){
    this.t+=dt;for(const k of this.masks)k.update?.(dt,this);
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
    const blur=n.kind==='stone'?.3:clamp(d*.09*(w.rooms[this.room]?.rev==='nave'||w.rooms[this.room]?.rev==='dome'?1.8:1),0,2.5);
    const at={x:n.x+rnd(-blur,blur),z:n.z+rnd(-blur,blur)};
    if(n.kind==='stone'||n.kind==='decoy'){this.sus=Math.min(this.sus,.4);this.go('search',{x:n.x,z:n.z},n.kind);return;}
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
    if(sd&&!w.free(this.x+nx*4,this.z+nz*4,.12)){sd.open=true;w.emit('door',{guard:this,door:sd});this.react=.5;return false;}
    if(w.free(this.x+nx,this.z+nz,.12)){this.x+=nx;this.z+=nz;}else if(w.free(this.x+nx,this.z,.12))this.x+=nx;else if(w.free(this.x,this.z+nz,.12))this.z+=nz;else{this.jam=(this.jam||0)+dt;if(this.jam>1){this.jam=0;this.way.shift();}}
    this.facing=Math.atan2(nx,-nz);this.room=w.roomAt(this.x,this.z,this.room);
    this.step-=v*dt;if(this.step<=0){this.step=this.stride*(v>1.5?1.15:1)*rnd(.95,1.05);w.emit('boot',{guard:this,floor:w.floorAt(this.x,this.z,this.room),fast:v>1.5});}
    return false;
  }
  update(dt){
    const w=this.w,m=w.me;this.sus=Math.max(0,this.sus-dt*.11);
    if(this.brain&&this.brain(dt)===true)return;
    if(!w.ghost&&!this.kind_ghost&&m.still<.05&&hyp(m.x-this.x,m.z-this.z)<.6&&this.state!=='caught'){this.state='caught';w.emit('caught',{guard:this});return;}
    if(this.state==='caught')return;
    if(this.state==='alert'){
      this.timer+=dt;
      if(this.timer>2.8){ // go and look, or let it go
        if(this.sus>.85&&this.want)this.go('search',this.want,'step');else{this.say('no');this.back();}}
      return;
    }
    if(this.state==='search'){
      if(this.react>0){this.react-=dt;return;}
      if(this.way.length){if(this.travel(dt,this.why==='step'?1.75:1.6))this.timer=0;return;}
      if(!this.timer&&hyp(m.x-this.x,m.z-this.z)<2.2&&this.why==='step')this.say('near');
      this.timer+=dt;if(this.timer>(this.why==='step'?3.4:4.6)){if(hyp(m.x-this.x,m.z-this.z)>1||this.why!=='step')this.say('no');this.back();}
      return;
    }
    if(this.state==='return'){if(this.travel(dt,this.speed)){this.state=this.route.length>1?'patrol':'post';this.pause=.5;}return;}
    if(this.route.length>1){
      if(this.pause>0){this.pause-=dt;return;}
      if(!this.way.length){const p=this.route[this.i];this.way=w.route(this,p);if(!this.way.length)this.i=(this.i+1)%this.route.length;}
      if(this.travel(dt,this.speed)){this.i=(this.i+1)%this.route.length;this.pause=rnd(...this.wait);w.emit('turn',{guard:this,soft:true});}
    }
  }
  back(){this.state='return';this.sus=.15;const p=this.route.length>1?this.route[this.i]:this.home;this.way=w_route(this,p);}
}
const w_route=(g,p)=>g.w.route(g,p);
Object.assign(W,{World,Guard,FLOORS,CARRY,RING,clamp,hyp,rnd,pick,rand,seed:s=>{seed=s>>>0;}});
}
if(typeof module!=='undefined')module.exports=W;
