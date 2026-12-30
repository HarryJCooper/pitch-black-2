// A room that joins a place nobody got ready must still sound as it was traced: its file is fetched at once, and it is written down.
// (Maps that grow while a chapter is played fetch theirs beforehand. A replay's log must have no LATE ECHO in it.)
'use strict';
const phone=require('./phone.cjs');
phone(11,async({page,assert,mode})=>{
  const said=[],files=[];page.on('console',m=>said.push(m.text()));page.on('request',q=>/ossuary.*\.bin/i.test(q.url())&&files.push(decodeURIComponent(q.url())));
  await mode('walk');
  const go=(first)=>page.evaluate(async first=>{const o={rects:[[-7,7,-10,3]],zones:[{name:'Long ossuary',test:()=>true,surface:'stone',room:[2.4,.6,2500,.06]}]};window.o1??=o;
    if(first)await PB.acoustics.also('ground-map',window.o1);PB.acoustics.enter('ground-map',window.o1);await new Promise(r=>setTimeout(r,1500));return PB.acoustics.active;},first);
  assert.ok(await go(false));assert.equal(said.filter(t=>/LATE ECHO/.test(t)).length,1,'nobody noticed');assert.equal(files.length,1,'nobody fetched it');
  assert.ok(await go(true));assert.equal(said.filter(t=>/LATE ECHO/.test(t)).length,1,'fetched beforehand, and still called late');
});
