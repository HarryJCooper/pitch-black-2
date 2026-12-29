// A small phone, real touches, one chapter. phone(chapter, test, {diff, story, skip})
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('./pw.cjs');
module.exports=async function phone(chapter,test,{diff=1,story={},skip=true}={}){
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
  const page=await browser.newPage({viewport:{width:390,height:780},hasTouch:true,isMobile:true});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'||/missing|unknown/i.test(m.text()))errors.push(m.text());});
  page.setDefaultTimeout(+process.env.WAIT||240000);
  try{
    await page.addInitScript(d=>{localStorage.setItem('pbnight.diff',JSON.stringify(d));localStorage.setItem('pbnight.toggleHolds','true');},diff);
    for(const k of ['b','d'])await page.addInitScript({path:require('path').join(__dirname,'epic-'+k+'-driver.js')});
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:8765');
    await page.waitForFunction(()=>document.getElementById('ready').textContent==='Sound ready');
    await page.getByRole('button',{name:'Play',exact:true}).tap();
    await page.waitForFunction(()=>PB.ctx?.state==='running'&&PB.state.scene>=0);
    await page.evaluate(({story,skip,chapter})=>{
      for(const [k,v] of Object.entries(story))PB.progress.set(k,v);
      window.heard=[];const add=PB.srcs.add;
      PB.srcs.add=function(s){heard.push({name:s.n,asset:s.asset,scheduled:s.positionAt,at:s.startedAt,x:s.x,z:s.z,g:s.g,mode:PB.state.mode});return add.call(this,s);};
      if(skip)setInterval(()=>{if(PB.state.mode==='skip')document.getElementById('kskip')?.click();},120);
      PB.go(chapter);
    },{story,skip,chapter});
    await page.waitForFunction(c=>PB.state.scene===c,chapter);
    const wait=(f,arg)=>page.waitForFunction(f,arg,{polling:20});
    await test({page,assert,kind:'chromium',wait,
      state:()=>page.evaluate(()=>JSON.parse(JSON.stringify(PB.state,(k,v)=>typeof v==='function'?undefined:v))),
      touch:k=>page.tap('#k'+k),mode:m=>wait(m=>PB.state.mode===m,m),
      heard:()=>page.evaluate(()=>heard)});
    assert.deepEqual(errors,[]);
  }catch(e){
    console.error('WHERE',await page.evaluate(()=>JSON.stringify({mode:PB.state.mode,scene:PB.state.scene,area:PB.state.area,phase:PB.state.world?.phase,cap:document.getElementById('cap').textContent})).catch(()=>''),errors);
    throw e;
  }finally{await browser.close();}
};
