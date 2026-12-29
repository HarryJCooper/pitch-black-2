// The five school bells: each stands somewhere you can walk to, joins the tune when you stop beside it, and is kept.
'use strict';
const assert=require('node:assert/strict'),phone=require('./phone.cjs');
(async()=>{const list=(process.env.PLACES||'2,3,15,19,7').split(',').map(Number);
for(const place of list)await phone(place,async({page})=>{
  for(const k of ['a','c','e'])await page.addScriptTag({path:require('path').join(__dirname,'epic-'+k+'-driver.js')}).catch(()=>{});
  // Where somebody is listening on the way in, the ordinary player gets across first.
  await page.evaluate(()=>{const press=(k,on)=>PB.input.press(k,on,'t'+k),release=()=>'LRFBZMIA'.split('').forEach(k=>PB.held[k]&&press(k,false)),seen=new WeakSet();let was=false;
    setInterval(()=>{const G=PB.state;if(!G.world?.quiet||G.mode!=='walk'||G.world.phase!=='quiet'){if(was)release();was=false;return;}was=true;
      const src=[...PB.srcs].filter(s=>s.g>0&&!s.dead),fresh=src.filter(s=>!seen.has(s));fresh.forEach(s=>seen.add(s));
      window.epicQADrivers?.a({G,held:PB.held,src,fresh,t:PB.now(),tap:k=>{press(k,true);press(k,false);},set:(k,on)=>{if(!!PB.held[k]!==on)press(k,on);},release,PB});},40);});
  // District Five starts with a road to cross.
  await page.evaluate(()=>{const set=(k,on)=>{if(!!PB.held[k]!==on)PB.input.press(k,on,'road'+k);},clear=()=>set('F',false);let on=false;
   setInterval(()=>{const G=PB.state,mode=G.mode;if(mode!=='road'){if(on)clear();on=false;return;}on=true;
   if(mode==='road'&&G.world?.road){const q=G.world.road,W=PB.roadway,v=2.2,z=q.z,lane=z>W.near-W.half?W.near:W.far,inside=Math.abs(z-lane)<W.half;
   const enter=(z-lane-W.half)/v-.3,leave=(z-lane+W.half)/v+.35;
   set('F',inside||z<W.far-W.half||!q.cars.some(c=>{if(c.z!==lane)return false;const a=-c.x*c.way,arrive=(a-W.long)/c.v,gone=(a+W.long)/c.v;return arrive<leave&&gone>enter;}));}
   },40);});
  const ready=()=>page.evaluate(i=>{const b=PB.bells[i],m=PB.map;return PB.state.mode==='walk'&&!!m&&m.clear(b.x,b.z)&&!PB.isFrozen();},place);
  await page.waitForFunction(i=>{const b=PB.bells[i],m=PB.map;return PB.state.mode==='walk'&&!!m&&m.clear(b.x,b.z)&&!PB.isFrozen();},place,{timeout:80000});
  assert(await ready());
  // Can you walk there from where you are standing?
  const reach=await page.evaluate(i=>{const b=PB.bells[i],m=PB.map,s=.4,k=(x,z)=>x+','+z,seen=new Set(),q=[[0,0]],me=PB.me;seen.add(k(0,0));
    while(q.length){const [a,c]=q.shift(),x=me.x+a*s,z=me.z+c*s;if(Math.hypot(x-b.x,z-b.z)<1.2)return true;for(const [p,r] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=[a+p,c+r];if(!seen.has(k(...n))&&m.clear(me.x+n[0]*s,me.z+n[1]*s)){seen.add(k(...n));q.push(n);}}if(seen.size>60000)break;}return false;},place);
  assert(reach,'no way to walk to the bell in '+place);
  // Streamer mode sees it ring, but must not show where: whatever light a sound makes is noted against that sound.
  await page.evaluate(()=>{window.lit={rang:0,shown:0};let now=null;const hear=LIGHT.hear,emit=LIGHT.emit;
    LIGHT.hear=(s,t)=>{now=s;const v=hear(s,t);if(s.hidden&&v.level>.001)lit.rang++;return v;};
    LIGHT.emit=(...a)=>{if(now?.hidden)lit.shown++;return emit(...a);};ST.set(true);});
  // It calls once you are in that part of the chapter, not from the far end.
  await page.evaluate(i=>{const b=PB.bells[i],m=PB.map;for(let r=8;r>2;r-=.5)for(let a=0;a<6.28;a+=.2){const x=b.x+Math.cos(a)*r,z=b.z+Math.sin(a)*r;if(m.clear(x,z)){PB.me.x=x;PB.me.z=z;return;}}},place);
  await page.waitForFunction(()=>heard.some(h=>/^chime/.test(h.name)),null,{timeout:40000});   // it calls
  await page.waitForFunction(()=>lit.rang>3,null,{timeout:20000});
  assert.equal(await page.evaluate(()=>lit.shown),0,'Streamer mode shows where the bell is in '+place);
  await page.evaluate(i=>{PB.me.x=PB.bells[i].x;PB.me.z=PB.bells[i].z+.5;},place);
  await page.waitForFunction(i=>(JSON.parse(localStorage.getItem('pbnight.epic.notes')||'null')||PB.progress.get('epic.notes',[])).includes(i),place,{timeout:15000});
  console.log('bell',place,'ok');
});})().catch(e=>{console.error(e);process.exit(1);});
