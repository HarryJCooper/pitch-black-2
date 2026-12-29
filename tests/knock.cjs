// The final door. KNOCK: a gap in ms, "old" for a save from before the gap was kept, or "none". CHOICE=L|R
'use strict';
const phone=require('./phone.cjs'),how=process.env.KNOCK||'712',knock=how!=='none',gap=how==='old'?320:+how||0,run=process.env.CHOICE==='R';
const story={'epic.finnExposed':true,...(knock?{'epic.chapelLessonClue':true}:{}),...(+how?{'epic.chapelKnockMs':+how}:{})};
phone(10,async({page,assert,wait,touch,mode,heard,state})=>{
  // Stand still first: you are told which way he is. Then walk to him.
  await mode('walk');await wait(()=>heard.some(s=>/^v_h[fblr]$/.test(s.name)));
  await page.evaluate(()=>{PB.me.x=PB.state.goal.x;PB.me.z=PB.state.goal.z+1;});await page.waitForTimeout(500);await touch('I');
  // Then on to the vault door, after his knock.
  await wait(()=>PB.state.world?.phase==='to-the-door'&&PB.state.mode==='walk'&&PB.state.goal);
  await page.evaluate(()=>{PB.me.x=PB.state.goal.x;PB.me.z=PB.state.goal.z+1;});await page.waitForTimeout(500);await touch('I');
  await mode('choice');
  const names=async()=>(await heard()).map(s=>s.name),count=async n=>(await names()).filter(x=>x===n).length;
  assert.equal(await page.locator('#kZ').count(),knock?1:0);
  assert.equal(await count(knock?'v_nr_door_twice':'v_e7'),1);
  if(knock){
    // Repeat gives way cleanly, then the whole exchange, then Mother's words are still there.
    await touch('Z');await wait(()=>PB.state.world?.answered);
    const taps=(await heard()).filter(s=>/^(chapel_tap|pass_tap)/.test(s.name)).slice(-4);
    assert.deepEqual(taps.map(t=>t.name),['chapel_tap0','chapel_tap1','pass_tap0','pass_tap0']);
    for(const i of [0,2])assert.ok(Math.abs(taps[i+1].scheduled-taps[i].scheduled-gap/1000)<.006,'the same gap both times');
    assert.ok(taps[0].x>0&&taps[2].x<0,'you on the right, Charlie on the left');
    assert.equal((await state()).hand,null,'knocking never makes the choice');
  }
  await touch(run?'R':'L');
  if(run){
    await wait(()=>PB.state.world?.phase==='yard'&&PB.state.world.lane===1);
    assert.equal(await count('v_nr_knock_door'),+knock);
    await wait(()=>!!heard.find(s=>s.name==='v_nr_yard_call')||PB.state.world?.lane===1);
  }else{
    // The way out of the vault past one more listener isn't what this checks (quiet.cjs does): go straight to its far end. The same for the walk to the water after it.
    await page.evaluate(()=>{window.skip=setInterval(()=>{const G=PB.state;
      if(G.mode==='walk'&&G.goal&&(G.world?.phase==='quiet'||G.world?.phase==='hand-brace')){PB.me.x=G.goal.x;PB.me.z=G.goal.z+.5;document.getElementById('kI')?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:9}));document.getElementById('kI')?.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:9}));}},400);});
    await mode('epc-passage');await touch('F');
    await wait(()=>PB.state.world?.phase==='hand-brace');await mode('epc-span');
    // Hold it steady, let go after two knocks.
    await page.evaluate(()=>{window.drive=setInterval(()=>{const w=PB.state.world,h=PB.held;if(w?.phase!=='hand-brace'){clearInterval(drive);h.F=h.L=h.R=false;return;}
      h.F=!w.ready;h.L=!w.ready&&w.lean>.18;h.R=!w.ready&&w.lean<-.18;},30);});
    await wait(()=>PB.state.world?.phase==='handrail');
    const taps=(await heard()).filter(s=>s.name==='pass_tap0'&&s.mode==='epc-span').slice(-2);
    assert.ok(Math.abs(taps[1].at-taps[0].at-(knock?gap/1000:.286))<.12,'he knocks your rhythm on the counterweight: '+(taps[1].at-taps[0].at));
  }
  assert.equal((await state()).falls,0);
  console.log('PASS knock',how,run?'tape':'hand');
},{diff:2,story}).catch(e=>{console.error(e);process.exitCode=1;});
