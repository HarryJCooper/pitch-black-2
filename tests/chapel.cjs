// The end of the first lesson: knock twice and see that your own gap is what gets saved. Nothing else is stored.
'use strict';
const path=require('path'),phone=require('./phone.cjs'),gap=+process.env.GAP||450;
phone(0,async({page,assert,wait})=>{
  for(const k of ['a','e'])await page.addScriptTag({path:path.join(__dirname,'epic-'+k+'-driver.js')});
  await page.evaluate(gap=>{
    let last=-9,first=0,seen=new WeakSet();const G=PB.state,tap=k=>{PB.input.press(k,true,'t'+k);PB.input.press(k,false,'t'+k);},set=(k,on)=>PB.input.press(k,on,'t'+k),release=()=>{for(const k of 'LRFZMAB')PB.input.press(k,false,'t'+k);};
    setInterval(()=>{const t=PB.now();
      if(G.mode==='epb-knock'){release();if(!first){first=t;tap('I');}else if(t-first>=gap/1000&&G.world.knocks===1&&t-last>.2){tap('I');last=t;}return;}
      if(G.mode==='skip'){if(t-last>.3){tap('skip');last=t;}return;}
      const src=[...PB.srcs].filter(s=>s.g>0&&!s.dead),fresh=src.filter(s=>!seen.has(s));fresh.forEach(s=>seen.add(s));
      if(G.world&&G.mode!=='none')window.epicQADrivers[G.world.part]?.({G,held:PB.held,src,fresh,t,tap,set,release,PB,opts:{}});
    },20);
  },gap);
  await page.waitForFunction(()=>PB.progress.get('epic.chapelKnockMs',null)!==null,null,{timeout:200000});
  const saved=await page.evaluate(()=>PB.progress.get('epic.chapelKnockMs',null));
  assert.ok(Math.abs(saved-Math.min(840,Math.max(185,gap)))<90,'saved '+saved);
  await wait(()=>PB.progress.get('epic.chapelLessonClue',false)===true);
  console.log('PASS lesson gap',gap,'saved',saved);
},{diff:2}).catch(e=>{console.error(e);process.exitCode=1;});
