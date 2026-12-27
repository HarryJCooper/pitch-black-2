const {chromium}=require('./pw.cjs'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});try{
 const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.addInitScript(()=>{localStorage.setItem('pbdirector.at','11');localStorage.setItem('pbdirector.visited','[11]');localStorage.setItem('pbdirector.migrated','1');});
 await p.goto('http://127.0.0.1:53966/');await p.waitForFunction(()=>document.getElementById('ready').textContent==='Sound ready');
 await p.getByRole('button',{name:'Continue: The Floodline'}).tap();await p.waitForFunction(()=>PB.state.scene===11&&PB.ctx?.state==='running');
 await p.evaluate(()=>{
  const G=PB.state, keys={L:'ArrowLeft',R:'ArrowRight',F:'ArrowUp',I:'e',skip:' '};let phase='to-exit',arrived=0,leftAt=null,secret=null,last=0;const history=[];const seen=new WeakSet();
  const press=(k,on)=>{const key=keys[k];window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key,code:key,bubbles:true,cancelable:true}));};
  const set=(k,v)=>{if(!!PB.held[k]!==v)press(k,v);};const release=()=>['L','R','F','I','skip'].forEach(k=>set(k,false));
  const tap=k=>{press(k,true);press(k,false)};
  const steer=q=>{const p=PB.rel(q.x,q.z);set('F',Math.abs(p.a)<.14);set('L',p.a<-.14);set('R',p.a>.14);};
  const tick=setInterval(()=>{const t=PB.now(),s=[...PB.srcs].filter(s=>!s.dead&&s.g>0);for(const v of s)if(!seen.has(v)){seen.add(v);history.push({t,n:v.n,mode:G.mode})}
   if(G.mode==='skip'){release();if(t-last>.4){tap('skip');last=t;}return;}
   if(G.mode==='epA-valve'){release();clearInterval(tick);window.freeExitResult={phase,history,arrived,leftAt,journal:JSON.parse(localStorage.getItem('pbdirector.discoveries')||'[]'),world:G.world};return;}
   if(G.mode!=='walk'||G.world?.phase!=='gallery'){release();return;}
   const gate=G.goal,near=PB.rel(gate.x,gate.z).d;
   if(phase==='to-exit'){if(near<gate.confirmRadius-.08){release();arrived=t;phase='linger';}else steer(G.nav||gate);return;}
   if(phase==='linger'){release();if(t-arrived>3.6){if(G.mode!=='walk'||G.world.phase!=='gallery'){window.freeExitError='auto advanced';clearInterval(tick);return;}secret=G.world.landmarks[0];phase='to-secret';leftAt=t;}return;}
   if(phase==='to-secret'){if(G.world.near===secret.id){release();tap('I');phase='wait-secret';}else steer(PB.map.route(secret));return;}
   if(phase==='wait-secret'){if(G.world.foundGallery.includes(secret.id)&&JSON.parse(localStorage.getItem('pbdirector.discoveries')||'[]').some(x=>x.id===secret.id)){phase='return';}return;}
   if(phase==='return'){if(near<gate.confirmRadius-.08){release();tap('I');phase='confirmed';}else steer(G.nav||gate);return;}
  },32);
 });
 await p.waitForFunction(()=>window.freeExitResult||window.freeExitError,{},{timeout:120000});
 const r=await p.evaluate(()=>({result:window.freeExitResult,error:window.freeExitError}));
 assert.ok(!r.error);assert.equal(r.result.phase,'confirmed');assert.ok(r.result.leftAt-r.result.arrived>=3.6);assert.ok(r.result.journal.some(x=>x.id==='flood-pressure-chart'));assert.ok(r.result.history.some(x=>x.n==='v_dr_flood_gate'));assert.deepEqual(errors,[]);
 await p.screenshot({path:'tests/director-free-exit.png'});fs.writeFileSync('tests/director-free-exit.json',JSON.stringify({...r.result,errors},null,2));console.log('PASS physical walk past exit, linger, return to explore chart, journal, deliberate interact, valve puzzle');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
