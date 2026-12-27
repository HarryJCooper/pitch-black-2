const pw=require('./pw.cjs'),fs=require('fs'),assert=require('node:assert/strict');
const kind=process.env.BROWSER||'chromium';
(async()=>{const b=await pw[kind].launch(kind==='chromium'?{channel:'chrome',headless:true}:{headless:true});try{
 const p=await b.newPage(kind==='webkit'?pw.devices['iPhone 13']:{});
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.goto((process.env.GAME_URL||'http://127.0.0.1:53967/'),{waitUntil:'domcontentloaded',timeout:60000});await p.waitForFunction(()=>document.querySelector('#ready').textContent==='Sound ready',{},{timeout:60000});
 const r=await p.evaluate(async kind=>{
  const index=PB.index,groups={},newKeys=Object.keys(index).filter(n=>/^v_n(?:[abcflmou]|[345][abcfmuo])_/.test(n));
  const needs=PB.scenes.map((s,i)=>({i,name:s.name,missing:s.need().filter(x=>!index[x]),newVoices:s.need().filter(x=>/^v_n(?:[abcflmou]|[345][abcfmuo])_/.test(x))}));
  for(const n of newKeys){const [i,o,l]=index[n];(groups[i]||=[]).push([n,o,l]);}
  const out=[],fail=[];const ctx=new OfflineAudioContext(2,128,48000);
  for(const [i,g] of Object.entries(groups)){const a=await(await fetch('audio/scene'+(+i+1)+'.flac')).arrayBuffer();for(let j=0;j<g.length;j+=6){await Promise.all(g.slice(j,j+6).map(async([n,o,l])=>{try{
   const clip=a.slice(o,o+l),audio=kind==='firefox'?await PBFLAC.decode(ctx,clip):await ctx.decodeAudioData(clip);
   if(audio.length<=0||audio.numberOfChannels!==1)throw Error('invalid voice');out.push({n,frames:audio.length,sr:audio.sampleRate,duration:audio.duration});
  }catch(e){fail.push({n,e:String(e)})}}))}}
  return {count:out.length,total:Object.keys(index).length,needs,titleNeeds:PB.calibrationNeeds||[],fail,out};
 },kind);
 // Older baseline contains no prefix da/db/dc/df/dm/dr/du. Director count exact.
 const expected=JSON.parse(fs.readFileSync("overnight/lines.json")).length;assert.equal(r.total,935+expected+JSON.parse(fs.readFileSync("overnight/sfx-manifest.json")).length);assert.equal(r.count,expected);assert.equal(r.needs.length,20);
 assert.deepEqual(r.fail,[]);assert.deepEqual(r.needs.flatMap(x=>x.missing),[]);assert.deepEqual(errors,[]);
 const playable=new Set([...r.needs.flatMap(x=>x.newVoices),...r.titleNeeds]);const unbound=r.out.filter(x=>!playable.has(x.n));assert.deepEqual(unbound,[]);
 fs.writeFileSync('tests/night-voice-'+kind+'.json',JSON.stringify({...r,errors},null,2));
 console.log('PASS',kind,r.count,'new voices,',r.needs.length,'scene need lists, all indexed needs present, no missing or unbound');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
