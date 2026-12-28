// Pressing and releasing Listen has to make its small sounds in every chapter. Loads each one as the game does.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('./pw.cjs');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
  const page=await browser.newPage(),warned=[];page.on('console',m=>{if(/missing|unknown/i.test(m.text()))warned.push(m.text());});
  try{
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:8765');
    await page.waitForFunction(()=>document.getElementById('ready').textContent==='Sound ready');
    const chapters=await page.evaluate(()=>PB.epicOrder.map(i=>[i,PB.scenes[i].name]));
    await page.getByRole('button',{name:'Play',exact:true}).click();await page.waitForFunction(()=>PB.ctx?.state==='running'&&PB.state.scene>=0);
    await page.evaluate(()=>PB.cancel());
    for(const [i,name] of chapters){
      const bad=await page.evaluate(async i=>{
        await PB.need(PB.chapterSounds(i));
        return ['zin','zout','bump','cloth','catch_breath','heart'].filter(n=>{const s=PB.play(n,{mode:'self',g:.01});return !s?.dur;});
      },i);
      assert.deepEqual(bad,[],name);
    }
    // And by holding Listen, in a chapter that used to be silent.
    await page.evaluate(()=>{window.heard=[];const add=PB.srcs.add;PB.srcs.add=function(s){heard.push(s.n);return add.call(this,s);};setInterval(()=>{if(PB.state.mode==='skip')document.getElementById('kskip')?.click();},120);PB.go(20);});
    await page.waitForFunction(()=>PB.state.scene===20&&PB.state.mode==='walk',null,{timeout:90000});
    await page.waitForTimeout(1500);
    await page.evaluate(()=>PB.input.press('Z',true,'t'));await page.waitForFunction(()=>PB.zoomOn,null,{timeout:20000});await page.waitForTimeout(300);await page.evaluate(()=>PB.input.press('Z',false,'t'));await page.waitForFunction(()=>!PB.zoomOn,null,{timeout:20000});await page.waitForTimeout(100);
    const heard=await page.evaluate(()=>heard);
    assert.ok(heard.includes('zin')&&heard.includes('zout'),'Listen is heard After the fall: '+heard.slice(-12));
    assert.deepEqual(warned,[]);console.log('PASS Listen sounds in',chapters.length,'chapters');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
