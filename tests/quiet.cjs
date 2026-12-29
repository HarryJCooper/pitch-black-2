// Quiet ground, by touch, on a small phone: standing still is safe, walking uncovered is heard,
// carrying on is caught, a thrown stone draws him away. PLACE=20 the yard, 22 the tank, 11 the pump floor, 12 the platform.
'use strict';
const assert=require('node:assert/strict'),phone=require('./phone.cjs');
const place=+(process.env.PLACE||20);
phone(place,async({page})=>{
  for(const k of ['a','e'])await page.addScriptTag({path:require('path').join(__dirname,'epic-'+k+'-driver.js')});
  // Reach the ground with the ordinary player, then take over.
  await page.evaluate(()=>{window.auto=setInterval(()=>{const G=PB.state,w=G.world,t=PB.now();if(w?.quiet){clearInterval(auto);for(const k of 'LRFZI')PB.input.press(k,false,'t'+k);return;}
    const tap=k=>{PB.input.press(k,true,'t'+k);PB.input.press(k,false,'t'+k);},set=(k,on)=>PB.input.press(k,on,'t'+k),release=()=>{for(const k of 'LRFZMAB')PB.input.press(k,false,'t'+k);};
    const d=window.epicQADrivers[w?.part];if(G.mode==='skip'){tap('skip');return;}if(G.mode==='choice'){tap('L');return;}
    if(d)d({G,held:PB.held,src:[...PB.srcs],fresh:[],t,tap,set,release,PB,opts:{}});},40);});
  await page.waitForFunction(()=>PB.state.world?.quiet&&PB.state.mode==='walk'&&!PB.isFrozen());
  const at=()=>page.evaluate(()=>{const q=PB.state.world.quiet;return {covered:q.covered,inside:q.inside,heard:q.heard,falls:q.falls,throws:q.throws,looking:q.looking,guard:{x:q.guard.x,z:q.guard.z},me:{x:PB.me.x,z:PB.me.z,h:PB.me.h},mode:PB.state.mode};});
  const put=(dx,dz)=>page.evaluate(([dx,dz])=>{const q=PB.state.world.quiet;PB.me.x=Math.max(-3,Math.min(3,q.guard.x+dx));PB.me.z=q.guard.z+dz;PB.me.h=0;},[dx,dz]);
  // He can start to whistle as you set off, and then he can't hear you: go back and try again.
  const noisy=async was=>{for(let i=0;i<8;i++){await put(0,5);await walk(true);const got=await page.waitForFunction(h=>PB.state.world.quiet.heard>h,was,{timeout:2600}).then(()=>true,()=>false);await walk(false);if(got)return;await bare();}throw Error('walking uncovered was never heard');};
  // Still, close to him, through a whole quiet spell.
  await put(1.2,3);await page.waitForTimeout(9000);let q=await at();
  assert.equal(q.heard,0,'heard while standing still');assert(q.inside);
  // Uncovered steps are answered. Start at the beginning of a quiet spell: set off at the end of one and the cover comes
  // back mid-stride, he hears nothing, and you walk past him to the far wall.
  const bare=async()=>{await page.waitForFunction(()=>{const q=PB.state.world.quiet;return !q.masked||q.covered;});await page.waitForFunction(()=>{const q=PB.state.world.quiet;return !q.covered&&!q.looking;});};
  await bare();
  const walk=on=>page.evaluate(on=>PB.input.press('F',on,'w'),on);
  await noisy(0);
  // Stop, and he gives up.
  await page.waitForTimeout(7000);q=await at();assert.equal(q.falls,0);
  // Throw behind: he goes to it.
  await page.evaluate(()=>{PB.me.h=Math.PI;});const before=await at();
  await page.evaluate(()=>{PB.input.press('I',true,'i');PB.input.press('I',false,'i');});
  await page.waitForFunction(()=>PB.state.world.quiet.throws===1);await page.waitForFunction(()=>PB.state.world.quiet.looking);
  await page.waitForTimeout(2500);q=await at();assert(Math.hypot(q.guard.x-before.guard.x,q.guard.z-before.guard.z)>1.5,'he did not go to the stone');
  // Turning on the spot is not walking.
  await page.waitForFunction(()=>!PB.state.world.quiet.looking,null,{timeout:20000});
  await put(1.2,3);let heard=(await at()).heard;await page.evaluate(()=>PB.input.press('R',true,'turn'));await page.waitForTimeout(6000);
  await page.evaluate(()=>PB.input.press('R',false,'turn'));q=await at();assert.equal(q.heard,heard,'heard while turning on the spot');
  // Heard first, then a stone: once it lands your steps are covered while he goes to it.
  await bare();
  await noisy(heard);
  await page.evaluate(()=>{PB.me.h=Math.PI;PB.input.press('I',true,'i');PB.input.press('I',false,'i');});
  await page.waitForTimeout(1500);q=await at();assert(q.looking&&q.covered,'a stone did not cover the steps after being heard');
  await page.evaluate(()=>{PB.me.h=0;});await put(0,5);heard=(await at()).heard;await walk(true);await page.waitForTimeout(1500);await walk(false);
  q=await at();assert.equal(q.falls,0);assert.equal(q.heard,heard,'heard again while he was at the stone');
  // Walk on and on: caught, put back, and still playing.
  await page.waitForFunction(()=>!PB.state.world.quiet.looking,null,{timeout:20000});
  await page.evaluate(()=>{window.walker=setInterval(()=>{const q=PB.state.world?.quiet;if(!q||q.falls){clearInterval(walker);PB.input.press('F',false,'w');return;}
    PB.me.x=Math.max(-3,Math.min(3,q.guard.x));PB.me.z=q.guard.z+4;PB.input.press('F',PB.state.mode==='walk',q.falls?'w':'w');},120);});
  await page.waitForFunction(()=>PB.state.world.quiet.falls===1);await page.waitForFunction(()=>PB.state.mode==='walk');
  await page.waitForTimeout(400);q=await at();assert(!q.inside,'put back where he can still hear');
  console.log('quiet ground',place,'ok',JSON.stringify({heard:q.heard,falls:q.falls,throws:q.throws}));
});
