// The examination ward: Mother's bag and hand, and the chance to check the last recording.
// CHECK=1 reaches for the recording again.
'use strict';
const phone=require('./phone.cjs'),check=process.env.CHECK==='1';
phone(19,async({page,assert,wait,heard,state})=>{
  await page.addScriptTag({path:require('path').join(__dirname,'epic-a-driver.js')});
  await page.evaluate(check=>{
    let last=-9,seen=new WeakSet(),key={L:'ArrowLeft',R:'ArrowRight',F:'ArrowUp',B:'ArrowDown',Z:' ',M:' ',I:'e',A:' ',skip:' '};
    const G=PB.state,event=(k,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key:key[k],bubbles:true})),tap=k=>{event(k,true);event(k,false);},set=(k,on)=>{if(!!PB.held[k]!==on)event(k,on);};
    setInterval(()=>{const t=PB.now(),src=[...PB.srcs].filter(s=>s.g>0&&!s.dead),fresh=src.filter(s=>!seen.has(s));fresh.forEach(s=>seen.add(s));
      if(G.mode==='listen'){if(check&&t-last>.6){tap('Z');last=t;}return;}
      if(!G.world||['skip','none'].includes(G.mode))return;
      window.epicQADrivers?.[G.world.quiet?'a':'d']?.({G,held:PB.held,src,fresh,t,tap,set,release:()=>'LRFBZMIA'.split('').forEach(k=>PB.held[k]&&event(k,false)),PB});},30);
  },check);
  await wait(()=>PB.state.world?.checkedMemory!==undefined);
  await wait(()=>PB.state.world?.phase==='names');
  const n=(await heard()).map(s=>s.name),count=x=>n.filter(y=>y===x).length;
  assert.equal((await state()).world.checkedMemory,check);
  assert.equal(count('ward_bag'),1);assert.equal(count('ward_knee'),1);
  assert.ok(n.indexOf('ward_bag')<n.indexOf('v_epd03')&&n.indexOf('v_epd03')<n.indexOf('ward_knee'));
  console.log('PASS ward',check?'checked the recording':'left it');
},{diff:2}).catch(e=>{console.error(e);process.exitCode=1;});
