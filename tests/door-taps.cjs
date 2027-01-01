// The three doors by touch, on a small phone: a tap starts one and another tap stops it; holding on works too.
//   GAME_URL=http://127.0.0.1:8781 node tests/door-taps.cjs
'use strict';
const phone=require('./phone.cjs');
phone(5,async({page,assert,mode})=>{
  const v=await page.evaluate(async()=>{
    const wait=s=>new Promise(r=>setTimeout(r,s*1000)),S=PB.state,g=document.getElementById('game');PB.cancel();await PB.need([...PB.chapterSounds(5)]);
    EF.touched=true;EFtest.taught.add('doors');S.world={part:'a',phase:'x'};PB.threeDoors().catch(()=>{});for(let i=0;i<400&&S.mode!=='doors';i++)await wait(.05);
    let id=50;const q=S.world.doors,x=innerWidth/2,y=innerHeight*.66,send=(t,n)=>(t==='pointerdown'?document.elementFromPoint(x,y):g).dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,pointerId:n,pointerType:'touch',button:0,clientX:x,clientY:y}));
    const touch=async s=>{const n=id++;send('pointerdown',n);await wait(s);send('pointerup',n);},o={mode:S.mode,shown:g.dataset.touch};
    await touch(.06);await wait(.35);o.tapped=PB.held.F;o.opening=q.open[1]>.05;await touch(.06);await wait(.1);o.again=PB.held.F;await wait(1);o.shut=q.open[1]===0;
    const h=touch(.6);await wait(.4);o.holding=PB.held.F;await h;await wait(.1);o.lifted=PB.held.F;PB.cancel();return o;});
  console.log(JSON.stringify(v));assert.ok(v.tapped&&v.opening&&!v.again&&v.shut&&v.holding&&!v.lifted);console.log('door taps ok');
});
