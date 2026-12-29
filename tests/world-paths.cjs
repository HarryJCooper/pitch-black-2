/* How sound travels, checked without playing any. node tests/world-paths.cjs */
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../pb3d/world.js'),'utf8').split('const PBWorld=')[0];vm.runInThisContext(src);
const {Space}=PBSpace;
const world={rooms:{nave:{x:[-8,8],z:[-30,0],high:14,wall:'stone',floor:'stone'},porch:{x:[-2,2],z:[0,4],high:3,wall:'wood',floor:'wood'},cell:{x:[8,12],z:[-6,-2],high:2.6,wall:'cloth',floor:'carpet'},yard:{x:[-10,10],z:[4,30],open:true,floor:'grit'}},
  doors:[{id:'d',a:'nave',b:'porch',x:0,z:0,w:1.6},{id:'c',a:'nave',b:'cell',x:8,z:-4,w:1,kind:'door',open:0},{id:'y',a:'porch',b:'yard',x:0,z:4,w:1.2}],props:[{x:-4,z:-10,w:1.4}]};
const s=new Space(world,1),P=(x,z)=>({x,z}),show=(n,p,q)=>{const t=s.from(P(...p)),a=s.arrive(t,P(...q)),f=l=>l&&`${l.len.toFixed(1)}m [${l.loss.map(v=>v.toFixed(0))}] at ${l.x.toFixed(1)},${l.z.toFixed(1)}`;console.log(n.padEnd(34),'air',f(a.air),'| wall',f(a.wall),'| into',a.into.toFixed(2),'| level',(10*Math.log10(s.level(t,P(...q)).e)).toFixed(1));return a};
for(const r of s.rooms)console.log(r.id,'T',r.T.map(v=>v.toFixed(2)).join(' '),'E dB',r.E.map(v=>(10*Math.log10(v)).toFixed(1)).join(' '));
let a=show('same room, clear',[0,-5],[0,-10]);assert(a.air.seen&&!a.wall);
a=show('behind a pillar',[-4,-6],[-4,-13]);assert(!a.air.seen&&a.air.loss[2]>a.air.loss[0]+3);
a=show('straight through a doorway',[0,2],[0,-10]);assert(a.air.seen);
a=show('round a doorway',[1.5,2],[-6,-1.5]);assert(!a.air.seen&&Math.abs(a.air.z)<2&&a.wall);
a=show('two rooms away',[-6,12],[-6,-6]);
a=show('shut door',[9.5,-4],[2,-4]);const shut=a.air.loss[1];s.door('c',1);a=show('same door open',[9.5,-4],[2,-4]);assert(shut>a.air.loss[1]+12);
/* same both ways, so a guard hears you exactly as well as you hear the guard */
for(const [p,q] of [[[1.5,2],[-6,-6]],[[-4,-6],[-4,-13]],[[9,-3],[-6,-20]],[[-6,12],[3,-9]]]){const x=s.route(s.from(P(...p)),P(...q)),y=s.route(s.from(P(...q)),P(...p));assert(Math.abs(x.len-y.len)<.01&&Math.abs(x.loss[1]-y.loss[1])<1,'not the same both ways')}
/* nothing jumps as you walk past the doorway */
let prev=null,worst=0,far=0;for(let x=-1.8;x<=1.8;x+=.03){const r=s.route(s.from(P(x,2)),P(-5,-2));if(prev){worst=Math.max(worst,Math.abs(r.loss[2]-prev.loss[2]));far=Math.max(far,Math.abs(Math.atan2(r.x-x,-(r.z-2))-prev.a))}prev={loss:r.loss,a:Math.atan2(r.x-x,-(r.z-2))}}
console.log('walking past a doorway, every 3 cm: largest change',worst.toFixed(1),'dB at 4 kHz,',(far*57.3).toFixed(1),'degrees');assert(worst<3&&far*57.3<8);
/* there is always a way through when places are joined, a finite one, and it is about as good the other way */
{let x=7,n=0,worse=0;const rnd=()=>(x=x*16807%2147483647)/2147483647,spot=()=>{for(;;){const p=P(-10+rnd()*22,-30+rnd()*60);if(s.clear(p.x,p.z,.25))return p}};
 for(let i=0;i<4000;i++){const a=spot(),b=spot(),r=s.route(s.from(a),b),q=s.route(s.from(b),a);assert(r&&q&&r.loss.every(Number.isFinite),'no way from '+[a.x,a.z,b.x,b.z,r&&r.loss].join());if(Math.abs(r.loss[1]-q.loss[1])>3)n++;worse=Math.max(worse,Math.abs(r.loss[1]-q.loss[1]))}
 console.log('4000 pairs, all joined up. More than 3 dB apart one way and the other:',n,'worst',worse.toFixed(1));assert(n<200)}
/* push */
for(const p of [0,1,2]){s.set(p);const t=s.from(P(1.5,2));const r=s.route(t,P(-6,-1.5));console.log('push',p,'corner',r.loss.map(v=>v.toFixed(0)).join(' '),'nave',s.byId.nave.T[1].toFixed(1)+'s','cell',s.byId.cell.T[1].toFixed(2)+'s')}
{const treble=[0,1,2].map(p=>{s.set(p);s.door('c',0);const l=s.route(s.from(P(9.5,-4)),P(2,-4)).loss;return l[2]-l[0]});console.log('treble lost through a shut door, beyond the bass',treble.map(v=>v.toFixed(0)).join(' '));assert(treble[0]<treble[1]&&treble[1]<treble[2])}
/* strange places: guards are fooled the same way */
{const g=new Space({rooms:{g:{x:[-17,17],z:[-17,17],round:true}},curves:[{x:0,z:0,r:16.8}]},1),l=z=>g.level(g.from(P(0,z)),P(0,-16.2)).e;assert(l(16.2)>l(12.5)*6);
 const k=new Space({rooms:{l:{x:[-60,60],z:[-240,5],open:true,floor:'water'}}},1),c=v=>{k.byId.l.carry=v;return k.level(k.from(P(0,0)),P(0,-200)).e};assert(c(1)>c(0)*10&&c(0)>c(-1)*10)}
s.set(1);let t0=process.hrtime.bigint();for(let i=0;i<300;i++){const t=s.from(P(-1+i*.003,2));for(let j=0;j<16;j++)s.arrive(t,P(-6+j*.5,-6))}console.log('one frame with 16 sounds',(Number(process.hrtime.bigint()-t0)/3e8).toFixed(3),'ms');
/* a door that swings into a room hides what stands behind its leaf, bit by bit as it opens, and is not bumped into */
{const w=new Space({rooms:{a:{x:[-4,4],z:[-5,0]},b:{x:[-6,6],z:[0,5]}},doors:[{id:'d',a:'a',b:'b',x:0,z:0,w:.9,kind:'door',open:0,swing:'b',hinge:0}]},1),l=o=>{w.door('d',o);return w.route(w.from(P(.6,.5)),P(-1.6,.5)).loss[1]},v=[0,.5,.6,.8,1].map(l);
 console.log('behind a door leaf as it opens',v.map(x=>x.toFixed(1)).join(' '));assert(v[1]-v[0]<.5&&v[4]>4&&v.every((x,i)=>!i||x>=v[i-1]-.01)&&w.clear(-.47,.5));assert.throws(()=>new Space({rooms:{a:{x:[-4,4],z:[-5,0]},b:{x:[-6,6],z:[0,5]}},doors:[{a:'a',b:'b',x:0,z:0,kind:'door',swing:'c'}]}))}
/* outdoors: more walls ring longer, a field has none of it, and sound carries down a tunnel */
{const O=open=>new Space({rooms:{r:{x:[-8,8],z:[-30,30],high:12,wall:'brick',floor:'stone',open}}},1).byId.r,yard=O('courtyard'),street=O('street'),wood=O('wood');
 console.log('courtyard, street, wood ring',[yard,street,wood].map(r=>r.T[1].toFixed(2)).join(' '));assert(yard.T[1]>street.T[1]&&[yard,street,wood].every(r=>r.T.concat(r.E,r.tone).every(v=>Number.isFinite(v)&&v>0)));
 const far=len=>{const g=new Space({rooms:{t:{x:[-3,3],z:[-len,0],high:5,wall:'concrete',floor:'concrete',secs:4}}},0),t=g.from(P(0,-1));return g.arrive(t,P(0,-29)).far};assert(far(400)>far(30));
 const d=new Space({rooms:{a:{x:[-4,4],z:[-5,0]},b:{x:[-4,4],z:[0,5]}},doors:[{id:'d',a:'a',b:'b',x:0,z:0,w:1,kind:'door',open:.33}]},0).doors[0].loss[1];assert(d>1&&d<6,'a door a third open')}
/* anything in open sight inside one space loses almost nothing, however the map is cut into rectangles. In 2.7 to 2.13 corners off to one side took 35 dB each */
{let x=11;const rnd=()=>(x=x*16807%2147483647)/2147483647,U=(a,b)=>a+rnd()*(b-a);let worst=0,n=0;const all=[];
 for(let m=0;m<40;m++){const R=[[-20,20,-20,0]];while(R.length<6){const p=R[Math.floor(rnd()*R.length)],cx=U(p[0],p[1]),cz=U(p[2],p[3]),w=U(1.5,14),d=U(1.5,14);R.push([cx-w,cx+w,cz-d,cz+d])}
  const box=r=>({x:[r[0],r[1]],z:[r[2],r[3]]}),maps=[{cover:R,rooms:{y:{x:[-60,60],z:[-60,60],open:true,test:()=>true}}},{rooms:Object.fromEntries(R.map((r,i)=>['r'+i,box(r)]))}];
  for(const w of maps)for(const push of [0,1]){const g=new Space(w,push);for(let i=0;i<40;i++){const r=R[Math.floor(rnd()*6)],p=()=>P(U(r[0]+.3,r[1]-.3),U(r[2]+.3,r[3]-.3)),a=p(),b=p(),q=g.route(g.from(a),b);n++;assert(q&&q.seen,'in sight');const l=Math.max(...q.loss.map((v,k)=>v-[.0003,.0011,.006][k]*8.7*q.len*3));worst=Math.max(worst,l);all.push(l);assert(l<12,`${l.toFixed(0)} dB lost in open sight, ${a.x},${a.z} to ${b.x},${b.z}`)}}}
 console.log(n,'pairs in open sight on 40 maps of overlapping rectangles, the usual loss',(all.sort((a,b)=>a-b),all[n>>1].toFixed(1)),'dB, one in a hundred',all[Math.floor(n*.99)].toFixed(1),'worst',worst.toFixed(1));assert(all[n>>1]<1&&all[Math.floor(n*.99)]<4)
 const R=[[-20,20,-20,0],[-5,5,-5,20],[10,30,-30,-10],[-3,3,-40,-18]],g=new Space({cover:R,rooms:{y:{x:[-20,30],z:[-40,20],open:true,test:()=>true}}},1),inn=p=>R.some(r=>p.x>r[0]+.25&&p.x<r[1]-.25&&p.z>r[2]+.25&&p.z<r[3]-.25),spot=()=>{for(;;){const p=P(U(-20,30),U(-40,20));if(inn(p))return p}};let most=0;
 for(let w=0;w<40;w++){let b=spot(),h=rnd()*6.28,prev=null;const t=g.from(spot());for(let i=0;i<400;i++){const q=P(b.x+.04*Math.sin(h),b.z-.04*Math.cos(h));if(!inn(q)){h+=1+rnd()*2;continue}b=q;const r=g.route(t,b),v=-r.loss[1]-8.686*Math.log(Math.max(.5,r.len));if(prev!=null)most=Math.max(most,Math.abs(v-prev));prev=v}}
 console.log('walking about on one of them, every 4 cm: largest change',most.toFixed(1),'dB');assert(most<8)}
assert(s.clear(0,0)&&!s.clear(3,0)&&!s.clear(-4,-10));console.log(s.around(0,-5));console.log('ok');
