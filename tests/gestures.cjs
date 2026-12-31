// Every way of playing has a gesture for each of its buttons, and a lesson that says so. A mode without one is a dead end on a phone.
//   GAME_URL=http://127.0.0.1:8781 node tests/gestures.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('./pw.cjs');
const root=path.join(__dirname,'..'),source=['game.js',...[...'abcde'].map(x=>`epic-part-${x}.js`)].map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n');
const used=new Set([...source.matchAll(/\bmode\('([^']+)'/g),...source.matchAll(/registerMode\('([^']+)'/g)].map(m=>m[1]));used.delete('none');
// The buttons each mode puts on the page, read out of game.js and the parts.
const MODES=eval('({'+source.match(/\nconst MODES = \{\n([\s\S]*?)\n\};/)[1]+'})');for(const m of source.matchAll(/registerMode\('([^']+)',(\[\[.*?\]\])/g))MODES[m[1]]=eval(m[2]);
(async()=>{
  const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}),p=await b.newPage({viewport:{width:390,height:844},hasTouch:true});
  await p.goto(process.env.GAME_URL||'http://127.0.0.1:8781',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof PB!=='undefined'&&PB.touchControls);
  const bad=await p.evaluate(([used,MODES])=>used.flatMap(m=>{
    const c=PB.touchControls[m];if(!c)return [m+': no gestures at all'];if(c.menu||c.pick)return [];
    const can=new Set([...(c.zones||''),...Object.values(c.stick||{}),...Object.values(c.flick||{}),c.still,c.tap,c.again]);
    return [...(MODES[m]||[]).filter(([k])=>!can.has(k)).map(([k,t])=>`${m}: nothing does ${k} (${t})`),...(c.say||m==='skip'?[]:[m+': no lesson'])];
  }),[[...used],MODES]);
  await b.close();console.log(used.size,'modes',bad);assert.deepEqual(bad,[]);console.log('gestures ok');
})().catch(e=>{console.error(e);process.exit(1);});
