const {chromium}=require('./pw.cjs'),fs=require('fs'),assert=require('node:assert/strict');
const url=process.env.GAME_URL||'http://127.0.0.1:53967';
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});try{
 const p=await b.newPage({viewport:{width:390,height:667},hasTouch:true,isMobile:true});const errors=[],warnings=[];
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.type()==='warning')warnings.push(m.text())});
 await p.goto(url);await p.waitForFunction(()=>document.querySelector('#ready').textContent==='Sound ready',{},{timeout:60000});
 await p.getByRole('button',{name:'Play',exact:true}).tap();await p.waitForFunction(()=>PB.ctx?.state==='running');await p.evaluate(()=>PB.go(9));
 const started=Date.now();
 while(Date.now()-started<65000){
  const x=await p.evaluate(()=>({m:PB.state.mode,w:PB.state.world?.combat}));
  if(x.m==='arena'&&x.w?.state==='windup'&&x.w.remaining>.55)break;
  if(x.m==='skip')await p.locator('#kskip').tap();
  await p.waitForTimeout(75);
 }
 const before=await p.evaluate(()=>({...PB.state.world.combat}));
 assert.equal(before.state,'windup');assert.ok(before.remaining>.5);
 await p.locator('#repeat').tap();await p.waitForFunction(()=>PB.state.world?.combat?.helping,{},{timeout:3500});
 const samples=[];for(let i=0;i<100;i++){
  const z=await p.evaluate(()=>({combat:{...PB.state.world.combat},voices:[...PB.srcs].filter(a=>a.n.startsWith('v_')&&!a.dead&&!a.stopping&&a.g).map(a=>a.n),tells:[...PB.srcs].filter(a=>['swoop','charge','grab'].includes(a.n)&&!a.dead&&!a.stopping&&a.g).map(a=>a.n)}));
  samples.push(z);if(!z.combat.helping)break;
  await p.waitForTimeout(100);
 }
 const during=samples.filter(x=>x.combat.helping),after=samples.at(-1).combat;
 assert.ok(during.length>=3,'help duration');assert.equal(after.helping,false);assert.equal(after.kind,before.kind);assert.equal(after.attempts,before.attempts);assert.equal(after.hp,before.hp);assert.ok(after.remaining>.6);
 assert.ok(during.some(x=>x.voices.length),'actual hint voice played');assert.ok(during.every(x=>x.tells.length===0),'No active tell during help');assert.ok(during.every(x=>x.combat.hp===before.hp&&x.combat.attempts===before.attempts),'no hidden damage or attack penalty');
 assert.deepEqual(errors,[]);
 fs.writeFileSync(process.env.OUT||'tests/night-combat-repeat.json',JSON.stringify({before,after,samples,errors,warnings},null,2));console.log('PASS real Repeat, frozen attack and restarted tell',before.kind,before.remaining,after.remaining,'samples',during.length);
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
