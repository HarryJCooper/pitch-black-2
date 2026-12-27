/* Actual title, live scene, paused audio replay, unchanged game clock,
   resume and current-run erasure. No simulated native phone claim. */
const assert=require('node:assert/strict'),fs=require('fs'),pw=require('./pw.cjs');
const url=process.env.GAME_URL||'http://127.0.0.1:53974',kind=process.env.BROWSER||'chromium';
(async()=>{const browser=await pw[kind].launch(kind==='chromium'?{channel:'chrome',headless:true}:{headless:true});try{
const page=await browser.newPage({viewport:{width:375,height:667},hasTouch:true,isMobile:true}),errors=[],warnings=[];
page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());else if(m.type()==='warning')warnings.push(m.text())});
await page.addInitScript(()=>{localStorage.setItem('pbnight.discoveries',JSON.stringify([{id:'old-visit',title:'Earlier discovery',line:'n3c_tower_flag'}]));});
await page.goto(url);await page.waitForFunction(()=>document.querySelector('#ready').textContent==='Sound ready',{},{timeout:60000});
await page.locator('#begin').tap();await page.waitForFunction(()=>PB.ctx?.state==='running',{},{timeout:15000});
await page.evaluate(()=>PB.go(11));await page.waitForFunction(()=>PB.state.scene===11&&PB.state.mode==='walk'&&PB.caseNotes.state().notes.some(n=>n.logical==='na_f01'),{},{timeout:90000});
await page.locator('#pause').tap();await page.waitForFunction(()=>PB.ctx.state==='suspended',{},{timeout:12000});
await page.locator('#case-summary').tap();const before=await page.evaluate(()=>({scene:PB.state.scene,mode:PB.state.mode,t:PB.now(),pose:{...PB.me},falls:PB.state.falls,notes:PB.caseNotes.state()}));
assert.ok(before.notes.notes.some(x=>x.logical==='na_f01'));assert.ok(!before.notes.notes.some(x=>x.logical==='n3c_tower_flag'));assert.equal(before.notes.context,'closed');
await page.getByRole('button',{name:'Listen: The freight docket',exact:true}).tap();
await page.waitForFunction(()=>PB.caseNotes.state().playing==='na_f01',{},{timeout:15000});await page.waitForTimeout(750);
const during=await page.evaluate(()=>({scene:PB.state.scene,mode:PB.state.mode,t:PB.now(),pose:{...PB.me},falls:PB.state.falls,gameAudio:PB.ctx.state,notes:PB.caseNotes.state()}));
assert.equal(during.gameAudio,'suspended');assert.equal(during.notes.context,'running');assert.ok(Math.abs(during.t-before.t)<.005);assert.equal(during.scene,before.scene);assert.equal(during.mode,before.mode);assert.deepEqual(during.pose,before.pose);assert.equal(during.falls,before.falls);
await page.locator('#resume').tap();await page.waitForFunction(()=>PB.ctx.state==='running'&&PB.caseNotes.state().context==='closed'&&!PB.caseNotes.state().playing,{},{timeout:12000});
await page.waitForTimeout(300);const resumed=await page.evaluate(()=>({t:PB.now(),notes:PB.caseNotes.state(),scene:PB.state.scene}));assert.ok(resumed.t>during.t);assert.equal(resumed.notes.count,before.notes.count);
await page.locator('#pause').tap();await page.waitForFunction(()=>PB.ctx.state==='suspended');await page.locator('#quit').tap();await page.waitForFunction(()=>PB.state.scene===-1);
assert.ok(await page.evaluate(()=>PB.caseNotes.state().count>0));
await page.locator('#begin').tap();await page.waitForFunction(()=>PB.state.scene===0);
const fresh=await page.evaluate(()=>({notes:PB.caseNotes.state(),oldArchive:JSON.parse(localStorage.getItem('pbnight.discoveries'))}));assert.equal(fresh.notes.count,0);assert.equal(fresh.oldArchive[0].id,'old-visit');assert.deepEqual(errors,[]);
fs.writeFileSync(process.env.OUT||'tests/night-case-notes-'+kind+'.json',JSON.stringify({kind,before,during,resumed,fresh,errors,warnings},null,2));console.log('PASS',kind,'case notes current run, actual isolated replay, frozen game clock and pose, resume, previous archive and reset.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
