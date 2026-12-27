const { chromium, webkit, devices }=require('./pw.cjs');
const fs=require('fs'),assert=require('node:assert/strict');
const record=process.env.RECORD, branch=process.env.BRANCH||'L', base=process.env.GAME_URL||'http://127.0.0.1:53967';
const out=process.env.OUT||'tests/opening-'+branch+'.json';
(async()=>{
 const type=process.env.MOBILE==='1'?webkit:chromium;
 const browser=await type.launch(type===chromium?{channel:'chrome',headless:true}:{headless:true});
 let fd=record?fs.openSync(record,'w'):null,seq=0,bytes=0;
 try{
 const page=await browser.newPage(type===webkit?devices['iPhone SE (3rd gen)']:{viewport:{width:840,height:800}});
 const errors=[],warns=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.type()==='warning')warns.push(m.text());});
 if(record){await page.exposeBinding('qaAudioChunk',(_,n,b64)=>{assert.equal(n,seq++);const b=Buffer.from(b64,'base64');fs.writeSync(fd,b);bytes+=b.length});await page.addInitScript({path:require('path').resolve('tests/epic-record-init.js')});}
 if(process.env.TOKEN){const tok=process.env.TOKEN;await page.route(base+'/**',r=>r.continue({headers:{...r.request().headers(),'OAI-Sites-Authorization':'Bearer '+tok}}));}
 await page.addInitScript(()=>{localStorage.setItem('pbdirector.saved','false');localStorage.setItem('pbdirector.at','7');localStorage.setItem('pbdirector.guide','0.6')});
 await page.goto(base,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.getElementById('ready').textContent==='Sound ready',{},{timeout:60000});
 if(record){await page.locator('#hrtf-profile').selectOption('D1');await page.waitForFunction(()=>PBHRTF.selected==='D1'&&!document.querySelector('#hrtf-profile').disabled);}
 await page.getByRole('button',{name:'Play',exact:true}).click();
 await page.waitForFunction(()=>PB.state.scene===0&&PB.ctx?.state==='running',{},{timeout:15000});
 await page.evaluate(({branch,miss})=>{
  const seen=new WeakSet(), timeline=[], modes=[], scenes=[], outcomes=[], overlaps=[];let start=PB.now(),prev='',scene=-1,choiceAt=null,choice=false,n=0,done=false,threats=[];
  function tap(k){const key=k==='L'?'ArrowLeft':'ArrowRight';for(const [name,kin] of [['keydown',true],['keyup',false]])window.dispatchEvent(new KeyboardEvent(name,{key,code:key,bubbles:true,cancelable:true}));}
  const timer=setInterval(()=>{
    const G=PB.state,t=PB.now(),src=[...PB.srcs].filter(s=>s.g>0&&!s.dead&&!s.stopping);
    if(G.scene!==scene){scenes.push({scene:G.scene,t});scene=G.scene;}
    const m=G.scene+':'+G.mode;if(m!==prev){modes.push({scene:G.scene,mode:G.mode,t});prev=m;}
    const fresh=src.filter(s=>!seen.has(s));for(const s of fresh){seen.add(s);timeline.push({scene:G.scene,mode:G.mode,t,asset:s.n,voice:s.n.startsWith('v_'),duration:s.dur,x:s.x,z:s.z,profile:s.pan?.profile||null});}
    if(G.scene===0&&G.mode==='choice'&&!choice){choiceAt??=t;if(t-choiceAt>.8){tap(branch);choice=true;}}
    if(G.scene===1&&G.mode==='ride'){
      const live=fresh.filter(s=>s.n==='mega');
      for(const s of live){n++;threats.push({t,x:s.x,z:s.z,hit:!(miss&&n===1)});if(!(miss&&n===1))tap(s.x<0?'R':'L');}
      const threat=src.filter(s=>s.n==='mega'&&s.z<-.8&&s.z>-26.3);
      const voices=src.filter(s=>s.n.startsWith('v_'));
      if(threat.length&&voices.length)overlaps.push({t,voice:voices.map(s=>s.n),threat:threat.map(s=>s.z)});
    }
    if(G.scene===11){clearInterval(timer);window.openingResult={timeline,modes,scenes,threats,overlaps,finished:true,falls:G.falls,choice:G.saved,oldSaved:localStorage.getItem('pbdirector.saved'),oldAt:localStorage.getItem('pbdirector.at'),newAt:localStorage.getItem('pbnight.at'),newGuide:localStorage.getItem('pbnight.guide'),state:window.render_game_to_text()};}
    window.openingProgress={scene:G.scene,mode:G.mode,t,caption:document.getElementById('cap').textContent};
  },28);
 },{branch,miss:process.env.MISS==='1'});
 // In the second route verify that pausing freezes the audio clock and retains the choice.
 if(process.env.MOBILE==='1'){
   await page.waitForFunction(()=>PB.state.scene===0&&PB.now()>2.8);
   await page.locator('#pause').tap();const a=await page.evaluate(()=>PB.now());await page.waitForTimeout(650);const b=await page.evaluate(()=>PB.now());assert.ok(Math.abs(a-b)<.05);
   await page.locator('#resume').tap();
   await page.locator('#game').focus();
 }
 let loops=0;
 while(loops++<180){await page.waitForTimeout(1000);const p=await page.evaluate(()=>({r:window.openingResult,p:window.openingProgress}));if(loops%5===0)console.log(JSON.stringify(p.p));if(p.r){
   const r=p.r;assert.equal(r.choice,branch==='L');assert.equal(r.oldSaved,'false');assert.equal(r.oldAt,'7');assert.equal(r.newAt,'11');assert.equal(r.newGuide,'0.6');assert.equal(r.falls,0);assert.equal(r.threats.length,10);assert.equal(r.overlaps.length,0);
   assert.ok(r.timeline.some(x=>x.asset==='v_no_shaun'));assert.ok(r.timeline.some(x=>x.asset==='v_op_title'));assert.ok(r.timeline.some(x=>x.asset===(branch==='L'?'v_no_saved_cb':'v_no_left_cb')));assert.ok(r.timeline.some(x=>x.asset==='v_no_queen'));assert.ok(r.timeline.some(x=>x.asset==='v_no_radio'));assert.equal(errors.length,0);
   await page.screenshot({path:out+'.png'});let meta;if(record){meta=await page.evaluate(()=>window.qaFinishAudio());assert.equal(meta.frames*4,bytes);fs.writeFileSync(record+'.json',JSON.stringify({...meta,bytes,seq,...r},null,2));}
   fs.writeFileSync(out,JSON.stringify({...r,errors,warns,meta},null,2));console.log('PASS',r.scenes,r.threats.length,'cue collisions',r.overlaps.length,'speech events',r.timeline.filter(x=>x.voice).length);return;
 }}
 throw Error('Opening did not reach Floodline');
 }finally{if(fd!==null)fs.closeSync(fd);await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
