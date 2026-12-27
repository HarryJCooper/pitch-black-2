// Targeted real-browser driver for integrated PB2 overnight. Not launched in agent.
// Usage: PB_URL=http://127.0.0.1:PORT PB_TEST_CASE=all node check-pass3-browser.cjs
// PB_TEST_CASE=crypt-sluice|vault-ring|crypt-direct|vault-direct|tune-learned|tune-standalone|all
// PB_SKIP=1 skips only skippable speech; default waits actual authored voices.
// Uses the actual keyboard event handler. No audio or scene-state mocks.
const assert=require('node:assert/strict'),fs=require('node:fs');
let pw;try{pw=require('playwright')}catch{pw=require(process.env.HOME+'/Code/WebCode/temp_pwa_fork/node_modules/playwright')}
const {chromium}=pw,url=process.env.PB_URL||'http://127.0.0.1:53957';
const caseName=process.env.PB_TEST_CASE||'all';
const all=['crypt-sluice','vault-ring','crypt-direct','vault-direct','tune-learned','tune-standalone'];
const cases=caseName==='all'?all:[caseName];assert.ok(cases.every(x=>all.includes(x)),'unknown test case');
const output=process.env.PB_OUTPUT||'pass3-browser-results.json';
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome'}),reports=[];
 try{
  for(const name of cases){
   const scene=name.startsWith('crypt')?5:name.startsWith('tune')?6:7,optional=name==='crypt-sluice'||name==='vault-ring',learned=name==='tune-learned',errors=[],warnings=[];
   const context=await browser.newContext({viewport:{width:390,height:740}}),page=await context.newPage();
   try{
    page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.type()==='warning')warnings.push(m.text())});
    await page.addInitScript(({scene,learned})=>{localStorage.setItem('pbnight.migrated','1');localStorage.setItem('pbnight.at',String(scene));localStorage.setItem('pbnight.visited','[2,5,6,7]');localStorage.setItem('pbnight.epic.listening.dispatch',JSON.stringify(learned));}, {scene,learned});
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
    await page.waitForFunction(()=>document.getElementById('ready').textContent==='Sound ready',null,{timeout:120000});
    const needCheck=await page.evaluate(scene=>{const need=PB.scenes[scene].need();const expected=scene===5?['ns3_sluice_release','v_n3u_c_sluice','v_n3u_c_pull','v_n3u_c_drain']:scene===7?['ns3_wheel_ratchet','v_n3u_v_ring','v_n3u_v_ring_aid','v_n3u_v_ring_fit','v_n3u_v_ring_use','v_n3u_v_names_echo']:['v_n3u_k_dispatch'];return Object.fromEntries(expected.map(n=>[n,!!PB.index[n]&&need.includes(n)]));},scene);
    assert.ok(Object.values(needCheck).every(Boolean),'new real pack/index/need missing '+JSON.stringify(needCheck));
    await page.locator('#cont').click();await page.waitForFunction(i=>PB.state.scene===i&&PB.ctx.state==='running',scene,{timeout:120000});
    await page.evaluate(({scene,name,optional,skip})=>{
     const S=PB.state,held=PB.held,seen=new WeakSet(),key={L:'ArrowLeft',R:'ArrowRight',F:'ArrowUp',I:'e',M:' ',A:' ',skip:' ',Z:' '};
     const taps={},zones=[],phases=[],voices=[],sounds=[],notes=[],checks={};let mode='',modeSince=0,last=-99,lastWorld=null,side='R',cryptTurn=null,openedAt=null,fitPosition=null,started=PB.now(),domError=null;
     let pumpRepeat=false,pumpLeftPending=false,pumpAbandoned=false,pumpResumed=false,shortcutPoint=false;
     let ringWrong=false,ringLeftPending=false,ringAbandoned=false,ringResumed=false;
     let demo=[],reply=[],replayed=false,fault=false;
     const pump={x:-18.5,z:-2.4},through={x:-18,z:-10.4},bench={x:15.4,z:-11.8},wedge={x:15,z:-6.5};
     const event=(k,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key:key[k],code:key[k],bubbles:true,cancelable:true}));
     const tap=k=>{event(k,true);event(k,false);taps[k]=(taps[k]||0)+1};
     const hold=(k,on)=>{if(!!held[k]!==on)event(k,on)};const release=()=>Object.keys(key).forEach(k=>{if(held[k])event(k,false)});
     const navigate=target=>{const portal=PB.map.route(target),p=PB.rel(portal.x,portal.z);hold('F',Math.abs(p.a)<.12);hold('L',p.a<-.12);hold('R',p.a>.12)};
     const mainGate=t=>{const g=S.goal;if(!g||!PB.map)return;
      if(g.confirm&&PB.rel(g.x,g.z).d<g.confirmRadius&&PB.map.sight(PB.me,g)&&t-last>.35){release();tap('I');last=t;}else navigate(g);
     };
     window.pass3Result=null;window.pass3Error=null;
     const handle=setInterval(()=>{
      try{
       const t=PB.now(),src=[...PB.srcs].filter(s=>s.g>0&&!s.dead&&!s.stopping),fresh=src.filter(s=>!seen.has(s));
       for(const s of fresh){seen.add(s);if(s.n.startsWith('v_'))voices.push(s.n);else if(!sounds.includes(s.n))sounds.push(s.n);
        if(scene===6&&S.world?.phase==='listen'&&S.mode!=='bells'&&/^chime[012]$/.test(s.n))demo.push(s.n.at(-1));}
       if(S.scene!==scene){clearInterval(handle);release();
        window.pass3Result={name,elapsed:t-started,lastWorld,taps,zones,phases,voices,sounds,notes,checks,falls:S.falls,openedAt,fitPosition,freed:JSON.parse(localStorage.getItem('pbnight.freed')||'null'),tapes:JSON.parse(localStorage.getItem('pbnight.tapes')||'[]'),journal:JSON.parse(localStorage.getItem('pbnight.discoveries')||'[]')};return;}
       const w=S.world;if(w){lastWorld=JSON.parse(JSON.stringify(w));if(!phases.includes(w.phase))phases.push(w.phase);if(S.area&&!zones.includes(S.area))zones.push(S.area);}
       if(S.mode!==mode){release();mode=S.mode;modeSince=t;last=-99;if(scene===6&&mode==='bells'){reply=demo.splice(0);notes.push({round:w.round,notes:reply.slice()});}}
       if(skip&&mode==='skip'&&t-modeSince>.25&&t-last>.4){tap('skip');last=t;}
       if(mode==='walk'&&w?.phase==='search'&&PB.map&&S.goal){
        if(scene===5){
         if(pumpLeftPending&&!pumpAbandoned){checks.pumpLeftClosed=!w.sluiceOpened&&w.sluicePulls===1&&!PB.map.clear(through.x,through.z);pumpAbandoned=true;pumpLeftPending=false;}
         if(optional&&!w.sluiceOpened){if(w.near==='crypt-sluice'&&t-last>.5){release();tap('I');last=t;if(pumpAbandoned)pumpResumed=true;}else navigate(pump);}
         else{
          if(optional&&!openedAt){openedAt=t;checks.pumpNoTeleport=PB.rel(pump.x,pump.z).d<2.3;checks.pumpOpenedRoute=PB.map.clear(through.x,through.z);}
          if(optional&&!shortcutPoint){if(PB.rel(through.x,through.z).d<1.15)shortcutPoint=true;else navigate(through);}
          if(!optional||shortcutPoint)mainGate(t);
         }
        }else if(scene===7){
         if(ringLeftPending&&!ringAbandoned){checks.ringLeftUnfitted=!w.stopRing&&w.stopRingFitAttempts===1&&w.part==='vault-explore';ringAbandoned=true;ringLeftPending=false;}
         if(optional&&!w.stopRing){if(w.near==='vault-stop-ring'&&t-last>.5){release();tap('I');last=t;if(ringAbandoned)ringResumed=true;}else navigate(bench);}
         else if(optional&&!w.wedge){if(!fitPosition){fitPosition={x:PB.me.x,z:PB.me.z};checks.ringNoTeleport=PB.rel(bench.x,bench.z).d<2.3;}
          if(w.near==='vault-wedge'&&t-last>.5){release();tap('I');last=t;}else navigate(wedge);}
         else mainGate(t);
        }
       }
       if(mode==='crypt-sluice'&&t-last>.38){
        if(!pumpAbandoned){if(w.sluicePulls===0)tap('L');else if(!pumpRepeat){tap('L');pumpRepeat=true;}else{checks.pumpRepeatRejected=w.sluicePulls===1;tap('I');pumpLeftPending=true;}}
        else{tap(w.sluiceLast==='L'?'R':'L');checks.pumpResumed=pumpResumed;}
        last=t;
       }
       if(mode==='feet'&&scene===5){
        if(w.phase==='chase'){const dr=src.find(s=>s.n==='draft');
         if(dr&&dr.z>=-.14&&t-last>.17){const k=dr.x<0?'L':'R';if(cryptTurn!==dr){cryptTurn=dr;tap(k);side=k;last=t;}else{tap(k);side=k;last=t;cryptTurn=null;}}
         else if(t-last>.27){side=side==='L'?'R':'L';tap(side);last=t;}
        }else if(t-last>.69){const box=src.find(s=>s.n==='mbox');if(w.phase==='creep'&&box&&box.z>-2&&box.z<1.8&&!JSON.parse(localStorage.getItem('pbnight.tapes')||'[]').includes(3)){tap('L');side='L';last=t;}else{side=side==='L'?'R':'L';tap(side);last=t;}}
       }
       if(mode==='choice'&&scene===5&&t-modeSince>.35&&t-last>.5){tap(optional?'L':'R');last=t;}
       if(scene===6&&mode==='bells'&&reply.length&&t-last>.20){
        if(!replayed){replayed=true;document.getElementById('repeat').click();reply=[];}
        else if(w.round===2&&!fault){fault=true;const n=reply.shift();tap(n==='0'?'R':'L');reply=[];}
        else tap(['L','M','R'][+reply.shift()]);last=t;
       }
       if(mode==='vault-ring'){
        if(!ringAbandoned){
         if(!ringWrong&&t-modeSince>.25){tap('A');ringWrong=true;last=t;}
         else if(ringWrong&&t-last>.45){tap('I');ringLeftPending=true;last=t;}
        }else{
         checks.ringResumed=ringResumed;
         for(const s of fresh)if(s.n==='tick'){if(s.rate>=1.45){hold('L',false);hold('R',false);tap('A');last=t;}else{hold('L',s.x<-.08);hold('R',s.x>.08);}}
        }
       }
       if(mode==='dial')for(const s of fresh)if(s.n==='tick'){if(s.rate>=1.45){hold('L',false);hold('R',false);tap('A');last=t;}else{hold('L',s.x<-.08);hold('R',s.x>.08);}}
       window.pass3Progress={mode,phase:w?.phase,world:w,me:{...PB.me},zone:S.area,goal:S.goal,t,caption:document.getElementById('cap').textContent,active:src.map(s=>[s.n,s.x,s.z,s.rate]).slice(-12)};
       if(!document.getElementById('error').hidden){domError=document.getElementById('error').textContent;throw Error(domError);}
      }catch(e){clearInterval(handle);release();window.pass3Error=String(e?.stack||e);}
     },33);
    },{scene,name,optional,skip:process.env.PB_SKIP==='1'});
    let result=null;
    for(let i=0;i<480;i++){
     await page.waitForTimeout(1000);const p=await page.evaluate(()=>({result:window.pass3Result,error:window.pass3Error,progress:window.pass3Progress}));if(p.error)throw Error(p.error);if(i%10===0)console.log(name,JSON.stringify(p.progress));if(p.result){result=p.result;break;}
    }
    assert.ok(result,'scene timed out '+name);const w=result.lastWorld;assert.equal(w.phase,'complete');
    if(scene===5){assert.equal(w.sluiceOpened,optional);assert.equal(w.shortcutUsed,optional);assert.equal(w.huskOutcome,optional?'released':'sealed');assert.ok(result.tapes.includes(3));assert.equal(result.freed,optional);
     if(optional){for(const [k,v] of Object.entries(result.checks))assert.equal(v,true,'crypt contract '+k);assert.ok(result.checks.pumpLeftClosed&&result.checks.pumpRepeatRejected&&result.checks.pumpOpenedRoute&&result.checks.pumpNoTeleport&&result.checks.pumpResumed);assert.equal(w.sluicePulls,6);assert.ok(result.zones.includes('Dry service conduit'));assert.ok(result.sounds.includes('ns3_sluice_release'));assert.ok(result.journal.some(x=>x.id==='crypt-sluice'));}else assert.equal(w.sluicePulls,0);}
    if(scene===6){assert.equal(w.knownCall,learned);assert.equal(w.latches,3);assert.equal(w.replays,1);assert.equal(w.mistakes,1);const r1=result.notes.find(x=>x.round===1).notes.join(''),r2=result.notes.find(x=>x.round===2).notes.join(''),r3=result.notes.find(x=>x.round===3).notes.join('');assert.equal(r1.length,3);assert.equal(r2.length,learned?3:4);assert.equal(r3,'01210');if(learned){assert.equal(r1,'201');assert.equal(r2,'210');}}
    if(scene===7){assert.equal(w.wedge,optional);assert.equal(w.stopRing,optional);assert.equal(w.pins,3);if(optional){assert.ok(result.checks.ringLeftUnfitted&&result.checks.ringNoTeleport&&result.checks.ringResumed);assert.ok(w.stopRingFitAttempts>=2);assert.ok(w.firstPinSpan>=18&&w.firstPinSpan<=30);assert.ok(result.sounds.includes('ns3_wheel_ratchet'));assert.ok(result.zones.includes('Service calibration bay'));assert.ok(result.journal.some(x=>x.id==='vault-stop-ring'));}else{assert.ok(w.firstPinSpan>=60&&w.firstPinSpan<=140);assert.equal(w.stopRingFitAttempts,0);}}
    assert.equal(result.falls,0);assert.equal(errors.length,0);assert.ok(!warnings.some(w=>/missing sound|Unknown voice/i.test(w)),'missing spoken/foley asset '+warnings.join(' '));
    reports.push({...result,needCheck,errors,warnings});fs.writeFileSync(output,JSON.stringify({url,skipUserSkippable:process.env.PB_SKIP==='1',reports},null,2));console.log('PASS',name,result.elapsed.toFixed(2),w.firstPinSpan||w.sluicePulls||w.latches);
   }finally{await context.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
