// A device that can't keep up: the rooms get lighter, then plain, and both are written down on the device, once each.
'use strict';
process.env.ACOUSTICS_MAY_FAIL='1';
const phone=require('./phone.cjs');
phone(11,async({page,assert,mode})=>{
  await mode('walk');
  const v=await page.evaluate(async()=>{
    const w=PB.acoustics.world,out=[],read=()=>JSON.parse(localStorage.getItem('pbnight.sound')||'[]');localStorage.removeItem('pbnight.sound');out.push(read().length);
    for(let i=0;i<2;i++){w.clock={t:performance.now()/1000-3,a:w.ctx.currentTime-.1,last:performance.now()/1000,late:1};try{w.keepUp();}catch(e){out.push(e.message);}}
    return {out,notes:read()};});
  console.log(JSON.stringify(v));assert.equal(v.out[0],0);assert.deepEqual(v.notes.map(n=>n.what),['lighter','off']);assert.ok(v.notes.every(n=>n.when&&n.version&&n.chapter===11&&n.place));console.log('noted ok');
});
