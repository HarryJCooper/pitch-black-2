// Knock twice in the chapel and see that your own gap is what gets saved. Nothing else is stored.
'use strict';
const phone=require('./phone.cjs'),gap=+process.env.GAP||450;
phone(16,async({page,assert,wait})=>{
  await page.evaluate(gap=>{
    let last=-9,first=0;
    const G=PB.state,tap=()=>['keydown','keyup'].forEach(n=>window.dispatchEvent(new KeyboardEvent(n,{key:'e',bubbles:true})));
    setInterval(()=>{const t=PB.now();
      // Go straight to the practice room, an optional room off the first passage.
      const room=G.surveyLandmarks?.find(v=>v.id==='chapel-practice');
      if(G.mode==='walk'&&room&&t-last>.8){Object.assign(PB.me,{x:room.x,z:room.z+.5,h:0});if(G.world.optional?.near){tap();last=t;}}
      if(G.mode==='epb-knock'){if(!first){first=t;tap();}else if(t-first>=gap/1000&&G.world.knocks===1)tap();}
    },15);
  },gap);
  await wait(()=>PB.progress.get('epic.chapelKnockMs',null)!==null);
  const saved=await page.evaluate(()=>PB.progress.get('epic.chapelKnockMs',null));
  assert.ok(Math.abs(saved-Math.min(840,Math.max(185,gap)))<90,'saved '+saved);
  await wait(()=>PB.progress.get('epic.chapelLessonClue',false)===true);
  console.log('PASS chapel gap',gap,'saved',saved);
},{diff:2}).catch(e=>{console.error(e);process.exitCode=1;});
