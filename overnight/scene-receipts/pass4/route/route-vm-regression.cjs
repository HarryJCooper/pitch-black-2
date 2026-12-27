const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=process.env.RUNTIME||'/tmp/pb2-night-pass3-runtime';
const s=fs.readFileSync(dir+'/game.js','utf8');
const text=s.slice(s.indexOf('function acousticMap('),s.indexOf('/* The actual sound stays where it belongs.')); 
const fallback='return path[Math.min(1,path.length-1)]||goal;';
assert(text.includes(fallback),'expected frozen baseline');
const improved=text.replace(fallback,'for(let i=path.length-1;i>=0;i--)if(sight(me,path[i]))return path[i];\n    return a;');
const rects=[[-2,2,-1.6,2.5],[-1.55,1.55,-11.8,.2],[-7.8,-1.0,-5.8,-1.9],[1,7.8,-9.4,-5.9],[-7.8,-5.0,-11.5,-4.8],[-7.8,-.7,-11.1,-8.7]];
const widened=rects.map((r,i)=>i===5?[-7.8,-.7,-11.1,-8.15]:r);
const seed={x:-5.47223864218887,z:-8.611818094688832,h:-74.46833333333332}; // live t=120
const goal={x:6.8,z:-7.6},main={x:0,z:-10.3};
function setup(script,rs){
 const me={...seed},held={},PB={zoomOn:false},S={mode:'walk'};const ticks=new Set();
 const clamp=(v,a,b)=>Math.max(a,Math.min(v,b)),rnd=(a,b)=>(a+b)/2;
 const ctx=vm.createContext({me,held,PB,S,clamp,rnd,fx(){},me_(){},tick:f=>{ticks.add(f);return ()=>ticks.delete(f)}});
 vm.runInContext(script,ctx);const map=ctx.acousticMap(rs,[{name:'test',test:()=>true,rate:1}]);
 function rel(x,z){const dx=x-me.x,dz=z-me.z,c=Math.cos(me.h),s=Math.sin(me.h);return {a:Math.atan2(dx*c+dz*s,dx*s-dz*c)};}
 return {me,map,held,rel,ticks,ctx};
}
function routeOne(script,rs,driverDt,engineDt,adaptive){
 const {me,map,held,rel,ticks,ctx}=setup(script,rs);
 ctx.navigateMap(map,{speed:3.25});
 let previous='',changes=0,notVisible=0,nextDriver=0,prevDriver=-driverDt;
 for(let t=0;t<40;t+=engineDt){
  // Runtime's world route cue interleaved with optional target guidance.
  if(Math.floor(t/.16)!==Math.floor((t-engineDt)/.16))map.route(main);
  if(t+1e-9>=nextDriver){
   nextDriver+=driverDt;
   const target=map.route(goal),p=rel(target.x,target.z);
   if(!map.sight(me,target))notVisible++;
   let k=target.x+','+target.z;if(k!==previous){changes++;previous=k;}
   const dt=t-prevDriver;prevDriver=t;
   const tol=adaptive?Math.max(.14,Math.min(.5,dt*1.75*.63)):.14;
   held.F=Math.abs(p.a)<tol;held.L=p.a<-tol;held.R=p.a>tol;held.Z=false;
  }
  for(const tick of ticks)tick(engineDt,t);
  if(Math.hypot(me.x-goal.x,me.z-goal.z)<2.0&&map.sight(me,goal))return {driverDt,engineDt,time:+t.toFixed(2),changes,notVisible,x:+me.x.toFixed(3),z:+me.z.toFixed(3)};
 }
 return {driverDt,engineDt,stuck:true,changes,notVisible,x:+me.x.toFixed(3),z:+me.z.toFixed(3),h:+me.h.toFixed(3)};
}
const cases=[['baseline',text,rects,false],['fallback',improved,rects,false],['fallback_adaptive_driver',improved,rects,true],['fallback_adaptive_widened',improved,widened,true]];
const receipt={method:'exact frozen game.js acousticMap and navigateMap, exact frozen relief loop rectangles, exact logged t=120 player state; headless Node VM with held inputs and actual physics ticks only; no browser or audio playback',seed,goal,cases:[]};
for(const [name,code,rs,adaptive] of cases){
 const {me,map}=setup(code,rs),q=map.route(goal),initial={target:q,visible:map.sight(me,q)};
 const runs=[];for(const d of [.025,.06,.10,.20,.35])for(const e of [.016,.032,.064])runs.push(routeOne(code,rs,d,e,adaptive));
 const result={name,initial,passed:runs.filter(x=>!x.stuck).length,hiddenWaypoints:runs.reduce((n,x)=>n+x.notVisible,0),maxSuccessfulSeconds:Math.max(...runs.filter(x=>!x.stuck).map(x=>x.time)),runs};
 receipt.cases.push(result);console.log(JSON.stringify({...result,runs:undefined}));
}
assert.equal(receipt.cases[0].initial.visible,false);
assert.equal(receipt.cases[1].initial.visible,true);
assert.equal(receipt.cases[1].hiddenWaypoints,0);
assert.equal(receipt.cases[2].passed,15);
assert.equal(receipt.cases[2].hiddenWaypoints,0);
fs.writeFileSync(__dirname+'/route-vm-regression.json',JSON.stringify(receipt,null,2));
