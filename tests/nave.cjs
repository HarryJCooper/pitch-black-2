// Walk into the wardens, then distract them. Every call must come from the guard who made it.
// SERVICE=1 arrives by the service gate, where the two wardens talk about it.
'use strict';
const phone=require('./phone.cjs');
phone(4,async({page,assert,wait,heard,state})=>{
  await wait(()=>PB.state.mode==='walk'&&PB.state.goal);
  await page.evaluate(service=>{
    window.calls=[];let last=-9;
    setInterval(()=>{
      const G=PB.state,t=PB.now(),w=G.world;
      if(G.mode==='walk'&&G.goal&&t-last>1){if(service)w.serviceUsed=true;Object.assign(PB.me,{x:G.goal.x,z:G.goal.z+.6,h:0});document.getElementById('kI')?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:7}));document.getElementById('kI')?.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:7}));last=t;}
      if(!w?.guards?.length||G.mode!=='nave')return;
      for(const s of PB.srcs)if(['w1','w2'].includes(s.voiceRole)&&!s.dead&&!s.stopping&&s.dur){
        const d=w.guards.map((g,i)=>((i===1)===(s.voiceRole==='w2'))?Math.hypot(s.x-g.x,s.z-g.z):Infinity);
        calls.push({n:s.n,x:s.x,z:s.z,d:Math.min(...d),t});}
    },40);
  },process.env.SERVICE==='1');
  await wait(()=>PB.state.mode==='nave');
  // Make noise until someone answers, stop, let it pass, then again so the other calls are heard.
  for(let i=1;i<=3;i++){
    await page.evaluate(()=>{PB.held.F=true;});
    await wait(n=>PB.state.world.heardCount>=n||PB.state.falls>0,i);
    await page.evaluate(()=>{PB.held.F=false;});
    if((await state()).falls)break;
    if(i===2){await page.waitForTimeout(700);await page.tap('#kL');}
    await page.waitForTimeout(5200);
  }
  const falls=(await state()).falls;
  if(!falls){await page.evaluate(()=>{setInterval(()=>{if(PB.state.mode==='nave'&&PB.state.falls===0)PB.held.F=true;},50);});await wait(()=>PB.state.falls>0||heard.some(s=>/watch_grab|v_lc$/.test(s.name))||PB.state.scene!==4);}
  const calls=await page.evaluate(()=>calls),names=[...new Set(calls.map(c=>c.n))];
  const far=calls.filter(c=>c.d>=.35&&!/watch_grab|v_lc$/.test(c.n));
  assert.ok(calls.length>10&&!far.length,'calls stay with their guard: '+JSON.stringify(far.slice(0,3)));
  assert.ok(calls.some((c,i)=>i&&c.n===calls[i-1].n&&Math.hypot(c.x-calls[i-1].x,c.z-calls[i-1].z)>.001),'and move with them');
  console.log('PASS nave',names.join(' '),'falls',(await state()).falls);
}).catch(e=>{console.error(e);process.exitCode=1;});
