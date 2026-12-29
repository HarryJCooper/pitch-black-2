/* The patrol road: walking out in front of a quad is a fall that puts you back somewhere safe; waiting for a gap gets you over.
   node pass8/serve.cjs 8772 &   GAME_URL=http://127.0.0.1:8772 node tests/road.cjs */
const {chromium}=require('./pw.cjs'),assert=require('assert');
(async()=>{
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']}),p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.GAME_URL||'http://127.0.0.1:8772');await p.waitForFunction(()=>typeof PB!=='undefined'&&PB.scenes?.length&&document.getElementById('ready').textContent==='Sound ready',null,{timeout:60000});
  await p.getByRole('button',{name:'Play',exact:true}).click();await p.waitForFunction(()=>PB.ctx?.state==='running'&&PB.state.scene>=0);await p.evaluate(()=>PB.cancel());
  const out=await p.evaluate(async()=>{
    const wait=s=>new Promise(r=>setTimeout(r,s*1000)),S=PB.state,held=PB.held,W=PB.roadway,o={tries:[]};await PB.need([...PB.chapterSounds(2)]);
    for(let go=0;go<4;go++){
      let done=false;PB.crossRoad().then(()=>done=true,e=>o.error=String(e));await wait(.2);const q=S.world.road,t0=performance.now();
      for(let i=0;i<200&&S.mode!=='road';i++)await wait(.1);
      if(!go){  // stand in the first lane until something comes
        while(q.z>W.near&&!q.falls){held.F=true;await wait(.02);}held.F=false;for(let i=0;i<400&&!q.falls;i++)await wait(.05);
        o.falls=q.falls;o.back=q.z;for(let i=0;i<100&&S.mode!=='road';i++)await wait(.1);}
      const was=q.falls;
      while(!done&&performance.now()-t0<90000){
        const z=q.z,lane=z>W.near-W.half?W.near:W.far,inside=Math.abs(z-lane)<W.half,enter=(z-lane-W.half)/2.2-.3,leave=(z-lane+W.half)/2.2+.35;
        held.F=inside||z<W.far-W.half||!q.cars.some(c=>{if(c.z!==lane)return false;const a=-c.x*c.way;return (a-W.long)/c.v<leave&&(a+W.long)/c.v>enter;});await wait(.02);}
      held.F=false;o.tries.push([done,q.falls-was,Math.round((performance.now()-t0)/100)/10]);await wait(.8);
    }
    o.left=[...PB.srcs].filter(s=>/^quad/.test(s.n)&&!s.stopping&&!s.dead).length;return o;});
  console.log(JSON.stringify(out));assert.deepEqual(errors,[]);assert(!out.error&&out.falls===1&&out.back===0&&out.left===0&&out.tries.every(t=>t[0]&&t[1]===0));console.log('PASS the patrol road');await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
