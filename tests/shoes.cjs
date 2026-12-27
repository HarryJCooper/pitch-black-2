// Real controls, recorded samples and the actual Floodline map. Start
// inside the wet bay, cross onto the grating, then keep holding Forward
// against a wall. A film of water must not become a second footstep.
'use strict';
const phone=require('./phone.cjs');
phone(11,async({page,assert,kind,wait,state,touch,mode})=>{
  await mode('walk');
  await page.evaluate(()=>{
    const add=PB.srcs.add;
    window.shoes=[];
    PB.srcs.add=function(s){
      if(s.ownFoot||s.footResidue||/^boot[0-9]$/.test(s.n)){
        shoes.push({clip:s.asset,g:s.g,x:s.x,y:s.y,z:s.z,where:PB.me.x,
          t:s.startedAt,start:s.positionAt,residue:!!s.footResidue});
      }
      return add.call(this,s);
    };
    Object.assign(PB.me,{x:-6.71,z:-3.89,h:Math.PI/2});
  });
  await touch('F');
  await wait(()=>PB.me.x>1.16);
  await page.waitForTimeout(260);
  const count=()=>page.evaluate(()=>shoes.length);
  const n=await count();
  await page.waitForTimeout(570);assert.equal(await count(),n,'stationary against the wall');
  await touch('F');await page.waitForTimeout(170);
  assert.equal(await count(),n,'no invented last foot against a wall');
  const first=await page.evaluate(()=>shoes);
  const steps=first.filter(x=>!x.residue);
  assert.ok(steps.length>=6);
  assert.match(steps[0].clip,/^st_wet/);
  assert.match(steps.at(-1).clip,/^st_metal/);
  for(const [i,s] of steps.entries()){
    assert.ok(s.g>0&&s.y<-1);
    if(i){
      const a=steps[i-1];
      assert.ok(s.x*a.x<0&&s.clip!==a.clip);
      assert.ok(s.t-a.t>=.28&&s.where>a.where);
    }
  }
  const wet=first.filter(x=>x.residue);
  assert.ok(wet.length>=2,'both feet have crossed the threshold');
  for(const x of wet){
    const same=steps.find(s=>s.x===x.x&&s.where===x.where);
    assert.match(x.clip,/^sole_grate/);assert.match(same.clip,/^st_metal/);
    assert.ok(x.g<same.g&&Math.abs(x.start-same.t-.047)<.005);
  }
  await page.tap('#pause');await wait(()=>PB.isFrozen());
  await page.tap('.pause-mix summary');
  const volume=page.locator('.pause-mix [data-level=footsteps]');
  await volume.focus();await page.keyboard.press('Home');assert.equal(await volume.inputValue(),'0');
  await page.tap('#resume');await wait(()=>!PB.isFrozen());
  await page.evaluate(()=>Object.assign(PB.me,{x:-6.71,z:-3.89,h:Math.PI/2}));
  await touch('F');await wait(()=>PB.me.x>1.16);await touch('F');
  const muted=await page.evaluate(n=>shoes.slice(n),n);
  assert.ok(muted.length>=6&&muted.every(x=>x.g===0&&!x.residue));
  assert.equal((await state()).falls,0);
  await page.tap('#pause');await wait(()=>PB.isFrozen());
  if(!await volume.isVisible())await page.tap('.pause-mix summary');
  await volume.focus();await page.keyboard.press('End');assert.equal(await volume.inputValue(),'135');
  await page.tap('#resume');await wait(()=>!PB.isFrozen());
  // Exercise a single wet foot, the opposite dry foot, and absorption.
  const run=await page.evaluate(async()=>{
    const sets=PB.footsteps.sets;
    await PB.need([...PB.chapterSounds(11),...sets.st_stone,...sets.st_soft,'boot0']);
    const step=(side,surface,sample=null)=>PB.footsteps.perform(side,{surface,sample});
    const start=shoes.length;
    step(1,'soft');step(-1,'wet');step(1,'stone');step(-1,'stone',1);
    step(-1,'stone');step(-1,'stone');step(-1,'stone');step(-1,'stone');
    step(1,'wet');step(1,'soft');step(1,'stone');
    return shoes.slice(start);
  });
  assert.ok(run.slice(0,4).every(s=>!s.residue),'calibration samples never affect live soles');
  const traces=run.filter(s=>s.residue);
  assert.equal(traces.length,3);
  assert.ok(traces.every(s=>s.x<0&&/^sole_film/.test(s.clip)));
  assert.ok(traces[0].g>traces[1].g&&traces[1].g>traces[2].g);
  console.log('PASS',kind,steps.length,'contacts,',wet.length,'decaying water traces, mute, wall and release');
}).catch(e=>{console.error(e);process.exitCode=1;});
