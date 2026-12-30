// Every sound that repeats, decoded and started as the game starts it: the loop must lie inside the sound,
// and the join must be no sharper than the sound itself ever is.
'use strict';
const phone=require('./phone.cjs');
phone(11,async({page,assert,mode})=>{
  await mode('walk');await page.evaluate(()=>PB.cancel());   // loading every loop pushes the chapter's own sounds out of memory, so it must not go on playing
  const rows=await page.evaluate(async()=>{
    const out=[],names=Object.keys(PB.loops).filter(n=>PB.index[n]);
    for(let i=0;i<names.length;i+=12){
      const some=names.slice(i,i+12);await PB.need(some);
      for(const n of some){
        const s=PB.play(n,{x:0,z:-9,g:.0001,loop:true,skipMap:true}),a=s?.s;if(!a?.buffer){out.push({n,none:true});continue;}
        const b=a.buffer,r=b.sampleRate;let jump=0,past=0;
        // a bend at the join, against the sharpest bends in the whole sound
        for(let c=0;c<b.numberOfChannels;c++){
          const d=b.getChannelData(c),from=Math.round(a.loopStart*r),to=Math.round((a.loopEnd||b.duration)*r),end=Math.min(to,d.length),bends=[];past=(to-d.length)/r;
          for(let k=2;k<d.length;k+=3)bends.push(Math.abs(d[k]-2*d[k-1]+d[k-2]));bends.sort((x,y)=>x-y);
          jump=Math.max(jump,Math.max(Math.abs(d[from]-2*d[end-1]+d[end-2]),Math.abs(d[from+1]-2*d[from]+d[end-1]))/(bends[Math.floor(bends.length*.999)]+1e-5));
        }
        out.push({n,asset:s.asset,past,jump:+jump.toFixed(2)});s.stop(0);
      }
    }
    return out;
  });
  const none=rows.filter(r=>r.none).map(r=>r.n),past=rows.filter(r=>r.past>.0005),jump=rows.filter(r=>r.jump>1.5);
  console.log(rows.length,'repeating sounds; past the end:',past.length,'jumps at the join:',JSON.stringify(jump),'not loaded:',none.join(' '));
  assert.ok(rows.length-none.length>40);assert.deepEqual(past,[]);assert.deepEqual(jump,[]);
});
