/* Actual title UI / mobile viewport, real HRTF render and smooth virtual turn.
No real physical head tracking or subjective perception assertion. */
const assert=require('node:assert/strict'),fs=require('fs'),pw=require('./pw.cjs');
const url=process.env.GAME_URL||'http://127.0.0.1:53967',kind=process.env.BROWSER||'chromium';
(async()=>{const browser=await pw[kind].launch(kind==='chromium'?{channel:'chrome',headless:true}:{headless:true});try{
 const page=await browser.newPage({viewport:{width:375,height:667},hasTouch:true,isMobile:true});const errors=[],warnings=[],requestFailures=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push({text:m.text(),location:m.location()});else if(m.type()==='warning')warnings.push(m.text())});
 page.on('requestfailed',r=>requestFailures.push({url:r.url(),error:r.failure()?.errorText}));
 await page.goto(url);await page.waitForFunction(()=>document.querySelector('#ready').textContent==='Sound ready',{},{timeout:60000});
 const settings=page.locator('#home details').filter({has:page.locator('summary',{hasText:'Sound mix'})});
 await settings.locator('summary').click();
 const clarity=settings.locator('[data-level=clarity]'),bearing=settings.locator('[data-level=bearing]'),master=settings.locator('[data-level=master]');
 const previousMaster=await master.inputValue();assert.equal(await clarity.isChecked(),false);assert.equal(await bearing.isChecked(),false);
 await clarity.check();await bearing.check();assert.equal(await master.inputValue(),previousMaster);
 assert.equal(await page.evaluate(()=>localStorage.getItem('pbnight.clarity')),'1');assert.equal(await page.evaluate(()=>localStorage.getItem('pbnight.bearing')),'1');
 await page.locator('#hrtf-profile').selectOption('D1');await page.waitForFunction(()=>PBHRTF.selected==='D1'&&!document.querySelector('#hrtf-profile').disabled,{},{timeout:60000});
 await page.locator('#cal-practice').tap();await page.waitForFunction(()=>!document.querySelector('#cal-panel [data-action=sweep]').disabled,{},{timeout:50000});
 const before=await page.evaluate(()=>({h:PB.me.h,m:PBHRTF.metrics(),mix:PB.mixSnapshot()}));await page.locator('#cal-panel [data-action=sweep]').tap();
 await page.waitForFunction(()=>[...PB.srcs].some(s=>s.n==='ns4_chain_tension'&&!s.dead&&!s.stopping),{},{timeout:30000});
 let samples=[];for(let i=0;i<40;i++){let x=await page.evaluate(()=>{const s=[...PB.srcs].find(s=>s.n==='ns4_chain_tension'&&!s.dead&&!s.stopping);return {h:PB.me.h,source:s?{x:s.x,z:s.z,a:s.a,d:s.d}:null,metric:PBHRTF.metrics(),mix:PB.mixSnapshot()};});if(!x.source)break;samples.push(x);await page.waitForTimeout(45);}
 await page.waitForFunction(()=>!document.querySelector('#cal-panel [data-action=sweep]').disabled,{},{timeout:15000});
 const after=await page.evaluate(()=>({h:PB.me.h,m:PBHRTF.metrics(),mix:PB.mixSnapshot()}));
 assert.ok(samples.length>=8);assert.ok(samples.every(x=>x.source.x===samples[0].source.x&&x.source.z===samples[0].source.z));assert.ok(after.h-before.h>.50&&after.h-before.h<.55);assert.ok(after.m.updates>before.m.updates);assert.equal(after.mix.clarity,1);assert.equal(after.mix.renderTrimDb,-2.5);
 await page.locator('#cal-exit').tap();
 const rooms=await page.evaluate(async()=>{await PB.start();PB.setRoom(1.8,.45,3100,.025);const a=PB.roomFingerprint();PB.setRoom(.4,.1,5000,.012);const b=PB.roomFingerprint();PB.setRoom(1.8,.45,3100,.025);const c=PB.roomFingerprint();return {a,b,c};});
 assert.deepEqual(rooms.a,rooms.c);assert.notDeepEqual(rooms.a,rooms.b);
 await page.reload();await page.waitForFunction(()=>document.querySelector('#ready').textContent==='Sound ready',{},{timeout:60000});assert.equal(await page.locator('#home [data-level=clarity]').isChecked(),true);assert.equal(await page.locator('#home [data-level=bearing]').isChecked(),true);assert.equal(await page.locator('#home [data-level=master]').inputValue(),previousMaster);const receipt={kind,previousMaster,before,samples,after,rooms,errors,warnings,requestFailures,meaning:'World-fixed source and virtual turn, no subjective localisation proof'};
 fs.writeFileSync(process.env.OUT||'tests/night-pass5-perception-'+kind+'.json',JSON.stringify(receipt,null,2));assert.deepEqual(errors,[]);console.log('PASS',kind,'smooth turn',samples.length,'samples',after.h-before.h,'rad, stable room, saved clarity/bearings and unchanged master.');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
