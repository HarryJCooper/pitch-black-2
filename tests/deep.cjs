// A small shut room answers low sounds in notes of its own: the bass is stronger in some places than in others, much more than without
// them, nothing is lost or doubled, and a sound that outlives the place is whole again.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('./pw.cjs');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']}),page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));await page.goto(process.env.GAME_URL||'http://127.0.0.1:8765');
  await page.waitForFunction(()=>document.getElementById('ready').textContent==='Sound ready');
  // a chapter that does nothing, to stand in
  await page.evaluate(()=>{const s=PB.scenes[PB.epicOrder[0]];s.need=()=>['ep_waterpump'];s.go=()=>new Promise(()=>{window.inside=true;});PB.progress?.set?.('x',1);});
  await page.getByRole('button',{name:'Play',exact:true}).click();await page.waitForFunction(()=>window.inside&&PB.ctx?.state==='running'&&!PB.isFrozen(),null,{timeout:60000});
  const v=await page.evaluate(async()=>{
    const A=PB.acoustics,wait=s=>new Promise(r=>setTimeout(r,s*1000)),c=PB.ctx,o={};
    const map={rects:[[-3,3,-3,3]],zones:[{name:'here',test:()=>true,surface:'stone',room:[.6,.2,4000,.02],high:2.8}],brief:'x',key:'x'};
    PB.map=null;await new Promise(r=>A.ready('ground-map',map).finally(r));PB.setRoom(.6,.2,4000,.02);A.enter('ground-map',{...map,brief:undefined});
    o.notes=!!A.world?.low;o.room=A.world?.space.rooms.map(r=>[r.id,r.V]);
    PB.map=null;
    const src=c.createAnalyser();src.fftSize=32768;src.smoothingTimeConstant=0;PB.mixer.master.connect(src);const f=new Float32Array(src.frequencyBinCount);
    const band=(a,b)=>{let e=0;for(let i=Math.round(a*src.fftSize/c.sampleRate);i<b*src.fftSize/c.sampleRate;i++)e+=10**(f[i]/10);return e;};
    const level=async()=>{let lo=0,mid=0,hi=0;for(let k=0;k<4;k++){await wait(.7);src.getFloatFrequencyData(f);lo+=band(50,160);mid+=band(250,500);hi+=band(800,4000);}return [lo,mid,hi].map(v=>+(10*Math.log10(v)).toFixed(1));};
    const walk=async()=>{const out=[];for(const [x,z] of [[0,0],[1.3,0],[2.4,0],[0,1.4],[0,2.5],[2.5,2.5],[1.2,1.4],[-2.4,2.2]]){PB.me.x=x;PB.me.z=z;PB.me.h=0;await wait(.6);out.push(await level());}return out;};
    /* steady noise, stronger the lower it is, in place of the pump */
    {const t=PB.play('ep_waterpump',{x:0,z:0,mode:'poi',loop:true,g:.001}),b=t.s.buffer;t.stop(.01);for(let k=0;k<b.numberOfChannels;k++){const d=b.getChannelData(k);let y=0,seed=7;for(let i=0;i<d.length;i++){seed=(Math.imul(seed,1664525)+1013904223)|0;y=.985*y+seed/2147483648*.17;d[i]=y*.5;}}await wait(.3);}
    const s=PB.play('ep_waterpump',{x:-1.8,z:-1.6,mode:'poi',loop:true,g:.12,priority:'critical'});s.guide=false;
    o.on=await walk();o.slot=A.world.slots.filter(Boolean).length;
    // while it sounds, the place is left and entered again without the notes
    A.leave();const low=PBWorld.World.prototype.sound;PBWorld.World.prototype.sound=function(){this.low=null;this.notes=null;this.slots=[];};
    A.enter('ground-map',{...map,brief:undefined});o.off=await walk();PBWorld.World.prototype.sound=low;o.dead=s.dead;
    return o;});
  await browser.close();console.log(JSON.stringify(v));assert.deepEqual(errors,[]);
  const mean=(k,b)=>v[k].reduce((n,x)=>n+x[b],0)/v[k].length,apart=v.on.map((x,i)=>x[0]-v.off[i][0]);
  assert(v.notes&&v.slot===1&&!v.dead);
  for(const b of [1,2])for(const [i,x] of v.on.entries())assert(Math.abs(x[b]-v.off[i][b])<4,'more than the bass changed at spot '+i);
  assert(Math.abs(mean('on',0)-mean('off',0))<4.5,'the bass is lost or doubled');
  assert(Math.max(...apart)-Math.min(...apart)>4,'the bass is the same everywhere');
  console.log('notes ok');
})();
