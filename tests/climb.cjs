/* Following a voice to another floor, eyes shut: across the room, up the stairs, and on.   node tests/climb.cjs
   Two floors, each its own map in the same co-ordinates. Both change over when the climber is half way. */
const fs=require('fs'),assert=require('assert');global.document={currentScript:{src:'file:///x/a.js'}};global.location={href:'file:///x/'};
const Space=new Function(fs.readFileSync(process.argv[2]||require('path').join(__dirname,'../pb3d/world.js'),'utf8')+';return PBSpace.Space')();
const hall={high:3,wall:'plaster',floor:'wood',above:'wood',below:'wood'},flight={x:-3,z:-4,w:1.2,top:{x:-3,z:-1}},far={x:14,z:3,w:1.2,top:{x:14,z:0}};
const down={rooms:{hall:{...hall,x:[-4,4],z:[-5,5]},next:{...hall,x:[4.2,16],z:[-5,5]}},doors:[{a:'hall',b:'next',x:4.1,z:2,w:1.1}],props:[{x:[-1.5,1],z:[-1,.2],high:2.6,mat:'wood'}]},
  up={rooms:{land:{...hall,x:[-4,1],z:[-5,5]},bed:{...hall,x:[1.2,16],z:[-5,5]}},doors:[{a:'land',b:'bed',x:1.1,z:3.5,w:1}]};
let seed=3;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;let found=0,n=0,worst=[0],lost=[];
for(const [stairs,name] of [[[flight],'one flight'],[[flight,far],'two flights']]){const low=new Space({...down,stairs},1),high=new Space({...up,stairs:stairs.map(h=>({...h,x:h.top.x,z:h.top.z,top:{x:h.x,z:h.z},to:-1}))},1);
  for(let k=0;k<30;k++){const spot=s=>{for(;;){const r=s.rooms[Math.floor(rnd()*2)],p={x:r.x[0]+.4+rnd()*(r.x[1]-r.x[0]-.8),z:r.z[0]+.4+rnd()*(r.z[1]-r.z[0]-.8)};if(s.clear(p.x,p.z,.3))return p}},p=spot(low),q=spot(high);const side={...q};let floor=0,on=null,u=0,was=null,off=0,ok=false;n++;
    for(let i=0;i<900;i++){const s=u>=.5||floor?high:low,left=1-(floor||u);/* how far above me he is */
      if(!left&&Math.hypot(p.x-q.x,p.z-q.z)<1.6){ok=true;break}
      side.storey=left;const t=s.from({x:p.x,z:p.z}),A=s.lead(t,side,s.arrive(t,side)),at=A.air;if(!at)break;
      const l=at.loss[1]+20*Math.log10(Math.max(.5,at.gain)),h0=Math.atan2(at.x-p.x,at.z-p.z);if(was!=null&&Math.abs(l-was)>worst[0])worst=[Math.abs(l-was),name,k,i,'up '+u.toFixed(2)];was=l;if(i%4===0)off=(rnd()-.5)*.7;const h=h0+off,d=.18;
      if(on){/* on the stairs there is only up and down */const X=on.top.x-on.x,Z=on.top.z-on.z,L=Math.hypot(X,Z);u+=(Math.sin(h)*X+Math.cos(h)*Z)/L*d/L;if(u<=0){u=0;on=null}else if(u>=1){p.x=on.top.x;p.z=on.top.z;floor=1;u=0;on=null}else{p.x=on.x+X*u;p.z=on.z+Z*u}continue}
      const go=(x,z)=>s.clear(x,z)&&(p.x=x,p.z=z,true);go(p.x+Math.sin(h)*d,p.z+Math.cos(h)*d)||go(p.x+Math.sin(h)*d,p.z)||go(p.x,p.z+Math.cos(h)*d);
      if(!floor)for(const f of stairs)if(Math.hypot(p.x-f.x,p.z-f.z)<.5){on=f;u=.02}}
    if(ok)found++;else lost.push([name,k,p.x.toFixed(1),p.z.toFixed(1),'to',q.x.toFixed(1),q.z.toFixed(1),floor,u.toFixed(2)].join(' '))}}
console.log(found+' of '+n+' found a floor up; biggest change in one step '+worst[0].toFixed(1)+' dB ('+worst.slice(1).join(' ')+')');lost.slice(0,8).forEach(l=>console.log(l));assert(found>=n*.95&&worst[0]<9)/* 8.1 as it stands, once, stepping off on to the new floor, whose walls count from then on */;console.log('ok');
