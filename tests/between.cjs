// A guard on his round who passes between you and a sound takes a little of its treble, nothing of its loudness, and never of his own.
'use strict';
const assert=require('node:assert/strict'),phone=require('./phone.cjs');
phone(+(process.env.PLACE||20),async({page})=>{
  for(const k of ['a','e'])await page.addScriptTag({path:require('path').join(__dirname,'epic-'+k+'-driver.js')});
  await page.evaluate(()=>{window.auto=setInterval(()=>{const G=PB.state,w=G.world,t=PB.now();if(w?.quiet){clearInterval(auto);for(const k of 'LRFZI')PB.input.press(k,false,'t'+k);return;}
    const tap=k=>{PB.input.press(k,true,'t'+k);PB.input.press(k,false,'t'+k);},set=(k,on)=>PB.input.press(k,on,'t'+k),release=()=>{for(const k of 'LRFZMAB')PB.input.press(k,false,'t'+k);};
    const d=window.epicQADrivers[w?.part];if(G.mode==='skip'){tap('skip');return;}if(G.mode==='choice'){tap('L');return;}
    if(d)d({G,held:PB.held,src:[...PB.srcs],fresh:[],t,tap,set,release,PB,opts:{}});},40);});
  await page.waitForFunction(()=>PB.state.world?.quiet&&PB.state.mode==='walk'&&!PB.isFrozen()&&PB.acoustics.world?.people?.length&&[...PB.srcs].some(s=>s.mode==='poi'&&!s.fix&&!s.ownFoot&&s.input&&!s.dead));
  const v=await page.evaluate(()=>{
    const A=PB.acoustics,w=A.world,e=w.ear,p=w.people[0],was={x:p.x,z:p.z},far=[...Array(16)].map((_,i)=>({x:Math.sin(i*Math.PI/8),z:-Math.cos(i*Math.PI/8)})).find(d=>[1,2,3].every(l=>w.space.at(e.x+l*d.x,e.z+l*d.z)===w.space.at(e.x,e.z)));
    const near=[...PB.srcs].find(s=>s.mode==='poi'&&!s.fix&&!s.ownFoot&&s.input),heard=at=>{const s=Object.assign(Object.create(near),{x:at.x,z:at.z,y:0,storey:0,guide:false,way3d:undefined,skipMap:false,routeFrom:undefined}),r=A.hear(s);return r&&{g:r.g,cut:r.cut};};
    const q={x:e.x+3*far.x,z:e.z+3*far.z},put=(along,side)=>{p.x=e.x+far.x*along+far.z*side;p.z=e.z+far.z*along-far.x*side;},o={room:w.space.at(e.x,e.z)?.id,ear:[e.x,e.z],far,people:w.people.length,guard:p===PB.state.world.quiet.guard};
    if(!far)return o;put(1.2,2);o.aside=heard(q);put(1.2,0);o.between=heard(q);put(-1,0);o.behind=heard(q);put(3,0);o.own=heard(q);Object.assign(p,was);return o;});
  console.log(JSON.stringify(v));
  assert(v.guard&&v.people===1);assert(v.between.cut<v.aside.cut*.85,'nobody dulls anything');assert(Math.abs(v.between.g/v.aside.g-1)<.01,'and it got quieter');
  assert.equal(v.behind.cut,v.aside.cut);assert.equal(v.own.cut,v.aside.cut);
  // once the place is over nobody is left standing there
  await page.evaluate(()=>{PB.go(PB.epicOrder[1],true);});await page.waitForFunction(()=>!PB.state.world?.quiet&&!PB.people().length,null,{timeout:30000});
  console.log('people between ok');
});
