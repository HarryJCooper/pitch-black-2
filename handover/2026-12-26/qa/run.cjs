'use strict';
const pw=require(process.env.PLAYWRIGHT_MODULE||'~/Code/WebCode/temp_pwa_fork/node_modules/playwright');
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const analyze=require('./analyze.cjs');
const url=process.env.GAME_URL||'http://127.0.0.1:53967',kind=process.env.BROWSER||'chromium',profile=process.env.PROFILE||'native',strafe=process.env.STRAFE||'none',skip=process.env.SKIP_INTRO==='1';
(async()=>{
 const b=await pw[kind].launch(kind==='chromium'?{headless:true,channel:'chrome'}:{headless:true});
 try{
  const p=await b.newPage({viewport:{width:375,height:667},hasTouch:true,isMobile:true,serviceWorkers:'block'}),errors=[],warnings=[];
  p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&!m.location().url.includes('fonts.googleapis.com'))errors.push(m.text());if(m.type()==='warning')warnings.push(m.text())});
  await p.addInitScript({path:path.join(__dirname,'cue-capture-init.js')});
  await p.route('https://fonts.googleapis.com/**',r=>r.abort());
  let hits=0;
  await p.route(/\/engine\.js(?:\?.*)?$/,async r=>{
   const upstream=await r.fetch();assert.ok(upstream.ok(),'engine loaded');let body=await upstream.text();
   const master='master = ctx.createDynamicsCompressor();',sound='const off = o.loop';
   assert.equal(body.split(master).length,2,'one exact master hook');assert.equal(body.split(sound).length,2,'one exact source hook');
   body=body.replace(master,master+' window.__cueQA.onMaster(master);').replace(sound,'window.__cueQA.onSource(this); '+sound);
   hits++;await r.fulfill({status:200,contentType:'text/javascript',body});
  });
  await p.goto(url);await p.waitForFunction(()=>document.querySelector('#ready').textContent==='Sound ready',{},{timeout:60000});assert.equal(hits,1);
  if(profile!=='native'){await p.locator('#hrtf-profile').selectOption(profile);await p.waitForFunction(x=>PBHRTF.selected===x&&!document.querySelector('#hrtf-profile').disabled,profile,{timeout:60000});}
  // Audio check starts context without initiating first story scene.
  await p.locator('#audio-check').tap();await p.waitForFunction(()=>PB.ctx?.state==='running'&&!document.querySelector('#audio-check').disabled,{},{timeout:30000});
  await p.evaluate(async()=>{await __cueQA.install(PB.end);__cueQA.arm();PB.go(9);});
  const report=await p.evaluate(({strafe,skip})=>new Promise((resolve,reject)=>{
    let arenaAt=null,guard=false,heldSide=false,firstAt=null,started=performance.now(),recoverAt=null,events=[],lastSkip=-10;
    const key=(key,on)=>{events.push({t:PB.now(),key,on});window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key,bubbles:true,cancelable:true}));};
    const timeout=setInterval(()=>{if(performance.now()-started>155000){clearInterval(timeout);clearInterval(timer);reject(Error('Captain timed capture timed out: '+JSON.stringify({scene:PB.state.scene,mode:PB.state.mode,combat:PB.state.world?.combat,qa:__cueQA.status(),cap:document.querySelector('#cap')?.textContent})));}},1000);
    const timer=setInterval(()=>{
      try{
       const q=PB.state.world?.combat,t=PB.now(),m=PB.state.mode,actual=__cueQA.status();
       if(skip&&m==='skip'&&t-lastSkip>.55){document.querySelector('#kskip')?.click();lastSkip=t;}
       if(m==='arena'&&q){
        if(arenaAt===null)arenaAt=t;
        if(strafe!=='none'&&!actual&&t-arenaAt<.70&&!heldSide){key(strafe==='left'?'ArrowLeft':'ArrowRight',true);heldSide=true;}
        if(heldSide&&(actual||t-arenaAt>=.70)){key(strafe==='left'?'ArrowLeft':'ArrowRight',false);heldSide=false;}
        if(actual&&firstAt===null)firstAt=actual.at;
        if(firstAt!==null&&t>=firstAt+.24&&!guard&&recoverAt===null){key('g',true);guard=true;}
        if(firstAt!==null&&q.state==='recover'&&recoverAt===null){recoverAt=t;if(guard){key('g',false);guard=false;}}
       }
       if(firstAt!==null&&recoverAt!==null&&t>=firstAt+2.3){clearInterval(timer);clearInterval(timeout);if(guard)key('g',false);if(heldSide)key(strafe==='left'?'ArrowLeft':'ArrowRight',false);resolve({events,arenaAt,firstAt,recoverAt,qaError:__cueQAError()});}
      }catch(e){clearInterval(timer);clearInterval(timeout);reject(e);}
    },20);
  }),{strafe,skip});
  const raw=await p.evaluate(()=>__cueQA.finish());
  const result=analyze(raw);
  const record={kind,profile,strafe,skipIntro:skip,url,report,result,errors,warnings};
  const out=process.env.OUT||path.join(__dirname,'cue-'+kind+'-'+profile+'-'+strafe+'.json');
  fs.writeFileSync(out,JSON.stringify(record,null,2));
  if(process.env.RAW)fs.writeFileSync(process.env.RAW,JSON.stringify(raw));
  console.log(JSON.stringify({out,cue:result.cue.n,asset:result.cue.asset,onsetDelayMs:result.onsetDelayMs,onset150ms:result.analysisWindows[2],expectedSide:result.directionalTruth.expectedSide,semanticCompetitor:result.semanticCompetitor.activeSpeechCount,action:result.action,errors,warnings},null,2));
  assert.deepEqual(errors,[]);assert.equal(report.qaError,null);assert.equal(result.cue.n,'swoop','actual first Captain baton tell');assert.ok(result.action.result,'real arena resolves attack');assert.ok(result.action.firstHeldAction,'game held real input');assert.ok(result.analysisWindows[2].finalPeak>0,'non-silent final mixed scene');
  if(strafe==='none'){assert.equal(result.action.guardDelta,1,'guard handles real baton strike');assert.equal(result.action.damageDelta,0,'no damage while guarding');}
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
