/* Everything read out during play has to have a recording. Lists what does not.
     node tests/voices.cjs            what a player hears today
     node tests/voices.cjs --script   as if every line in pass10/lines.json were recorded
   Needs Playwright, and a server: GAME_URL (http://127.0.0.1:8772). */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),script=process.argv.includes('--script');
const lines=JSON.parse(fs.readFileSync(path.join(root,'pass10/lines.json'),'utf8'));
(async()=>{
  const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}),p=await b.newPage({viewport:{width:390,height:844},hasTouch:true}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  if(script)await p.route('**/data.js',async r=>{
    const a=await r.fetch(),rd=Object.fromEntries(Object.entries(lines).filter(([k])=>k.startsWith('rd_')));
    await r.fulfill({response:a,body:await a.text()+`\n;{const n=${JSON.stringify(rd)};for(const k in n)if(!PB.index['v_'+k]){PB.lines[k]=n[k];PB.index['v_'+k]=PB.index.v_i3;}}`});
  });
  await p.goto(process.env.GAME_URL||'http://127.0.0.1:8772',{waitUntil:'domcontentloaded'});await p.waitForTimeout(600);
  // The words of every control lesson and every choice in the running order.
  const source=['game.js',...'abcde'.split('').map(x=>`epic-part-${x}.js`)].map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n');
  const CUT=['Hear private cylinder'];
  const labels=new Set(['Knock twice','Replay pattern','Compare desks','Retained','Transferred','Pending','Mara Venn','Ivo Tern','Edda Sorn','Back to seal','Recall the vault','Recall tape two','Replay evidence']);
  const pair=/(?:labels *[:=] *|mode\('choice', *|branch\([^[\]]*|decide\([^[\]]*)\[((?:'[^']*'|"[^"]*") *, *(?:'[^']*'|"[^"]*"))\]/g;
  for(const m of source.matchAll(pair)){const two=eval('['+m[1]+']');if(!CUT.includes(two[0]))two.forEach(x=>labels.add(x));}
  for(const m of source.matchAll(/await choose\(([^;]*?)\)\)?(?:===|;)/g))for(const q of m[1].matchAll(/'([^']*)'|"([^"]*)"/g))labels.add(q[1]??q[2]);
  for(const m of source.matchAll(/names:\['(\w+)','(\w+)'\]/g)){const [,x,y]=m;for(const [u,v] of [[x,y],[y,x]]){labels.add(`${u}, then ${v.toLowerCase()}`);labels.add('Hear '+u.toLowerCase());}}
  const all=await p.evaluate(labels=>{
    const skip=['ride','epb-echo','epb-bearing'];   // only in chapters left out of the running order
    const says=Object.entries(PB.touchControls).filter(([k,c])=>c.say&&!skip.includes(k)).map(([k,c])=>c.say);
    const names=PB.epicOrder.map(i=>'Paused. '+PB.scenes[i].name+'.');
    const read=[...says,...EFtest.fixed,...labels,...names],used=new Set(read.flatMap(t=>EF.recorded(t)||[]));
    window.usedLines=used;return read.filter(t=>!EF.recorded(t));
  },[...labels]);
  // Walk the whole pause page with the voice switched on.
  await p.evaluate(()=>{window.heard=[];const s=EF.say;localStorage.clear();});
  await p.evaluate(()=>{for(const m of ['bells'])EFtest.taught.add(m);});
  await p.click('#begin');await p.waitForFunction(()=>PB.state.scene>=0&&PB.ctx?.state==='running');await p.waitForTimeout(2500);
  const walked=await p.evaluate(async()=>{
    const out=[],sleep=ms=>new Promise(r=>setTimeout(r,ms)),bad=[];let said='',count=0;
    const note=()=>{if(EF.said!==said){said=EF.said;count++;const r=EF.recorded(said);if(r)r.forEach(x=>usedLines.add(x));else bad.push(said);}};
    EF.touched=true;PB.input.pause(true);EF.page.open(true);await sleep(200);note();
    const engine=EF.saidBy;
    const kinds=[];
    for(let i=0;i<14;i++){
      EF.page.step(1);note();const at=EF.page.now();kinds.push(at);
      if(/section$/.test(at)){
        EF.page.choose();await sleep(20);note();
        for(let j=0;j<14;j++){EF.page.step(1);note();const el=document.querySelector('.ef-at');
          if(el?.matches('input[type=range]')){EF.page.choose();note();EF.page.step(1);note();EF.page.step(-1);note();EF.page.choose();note();}
          if(el?.matches('input[type=checkbox]')&&!el.matches('[data-eyes]')){EF.page.choose();note();EF.page.choose();note();}}
        EF.page.back();note();
      }
    }
    EF.page.back();note();
    document.getElementById('how').click();note();
    await sleep(700);
    return {unused:Object.keys(PB.lines).filter(k=>k.startsWith('rd_')&&!usedLines.has(k)),bad:[...new Set(bad)],count,engine,after:EF.saidBy,talking:EF.talking()};
  });
  console.log(JSON.stringify({unrecorded:all,onPausePage:walked.bad,notReached:script?walked.unused:undefined,spoken:walked.count,by:walked.engine,errors},null,1));
  await b.close();
  process.exit(errors.length||(script&&(all.length||walked.bad.length))?1:0);
})();
