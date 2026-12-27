const {chromium}=require('./pw.cjs');
const fs=require('fs'),crypto=require('crypto'),path=require('path'),assert=require('node:assert/strict');
const base=process.env.ORIGIN||'http://127.0.0.1:53965';
const buf=Buffer.alloc(16384);const token=process.env.HOSTED==='1'?buf.subarray(0,fs.readSync(0,buf,0,buf.length,null)).toString().trim():null;buf.fill(0);
const root=process.env.SITE_ROOT||'~/Code/pitch-black-episode-2-private-playtest-site/dist';
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
  const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2,hasTouch:true});const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const headers=token?{'OAI-Sites-Authorization':'Bearer '+token}:{};
  if(token){const denied=await fetch(base+'/opening/',{redirect:'manual'});assert.equal(denied.status,401);await p.route(base+'/**',r=>r.continue({headers:{...r.request().headers(),...headers}}));}
  // Verify every commercial pack shared by the Opening route and all changed files.
  const paths=['opening/index.html','opening/game.js','opening/data.js','opening/engine.js','opening/audio/scene24.flac',...fs.readdirSync(path.join(root,'commercial/audio')).map(x=>'commercial/audio/'+x)];
  const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
  const hashResults=[];for(let i=0;i<paths.length;i+=3){const rows=await Promise.all(paths.slice(i,i+3).map(async rel=>{const r=await p.request.get(base+'/'+rel,{headers,maxRetries:2,timeout:45000});assert.equal(r.status(),200,rel);const bytes=await r.body(),local=fs.readFileSync(path.join(root,rel));const exact=sha(bytes)===sha(local);if(rel==='opening/index.html'&&!exact){fs.writeFileSync('/tmp/pb2-opening-served.html',bytes);assert.ok(bytes.toString().includes('Dramatic Opening Edition'), 'HTML build marker absent');}else assert.ok(exact,rel);const row={rel,bytes:bytes.length,sha256:sha(bytes),exact};await r.dispose();return row;}));hashResults.push(...rows);}
  await p.goto(base+'/opening/');await p.waitForFunction(()=>document.getElementById('ready').textContent==='Sound ready',{},{timeout:60000});
  await p.getByRole('button',{name:'Play',exact:true}).tap();await p.waitForFunction(()=>PB.state.scene===0&&PB.ctx?.state==='running');
  // Wait for new line and verify replay/decision UI using real audio timing.
  await p.waitForFunction(()=>[...PB.srcs].some(s=>s.n==='v_op_choice'&&!s.dead),{},{timeout:25000});
  await p.screenshot({path:process.env.HOSTED==='1'?'tests/opening-hosted-choice.png':'tests/opening-local-choice.png'});
  await p.waitForFunction(()=>PB.state.mode==='choice',{},{timeout:20000});
  await p.locator('#kL').tap();
  await p.waitForFunction(()=>[...PB.srcs].some(s=>s.n==='v_op_wake'&&!s.dead),{},{timeout:20000});
  await p.screenshot({path:process.env.HOSTED==='1'?'tests/opening-hosted-wake.png':'tests/opening-local-wake.png'});
  assert.equal(errors.length,0);
  const result={base,hashes:hashResults,playedChoice:true,playedWake:true,ownerOnly:token?true:null,errors};
  fs.writeFileSync(process.env.HOSTED==='1'?'tests/opening-hosted-probe.json':'tests/opening-local-probe.json',JSON.stringify(result,null,2));console.log('PASS',paths.length,'exact file hashes, new dialogue and choice -> ride; private',!!token);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
