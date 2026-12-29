/* Three shut doors: the cupboard and the room with someone in it send you back, the big empty one lets you through.
   node pass8/serve.cjs 8772 &   GAME_URL=http://127.0.0.1:8772 node tests/doors.cjs */
const {chromium}=require('./pw.cjs'),assert=require('assert');
(async()=>{
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']}),p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.GAME_URL||'http://127.0.0.1:8772');await p.waitForFunction(()=>typeof PB!=='undefined'&&PB.scenes?.length&&document.getElementById('ready').textContent==='Sound ready',null,{timeout:60000});
  await p.getByRole('button',{name:'Play',exact:true}).click();await p.waitForFunction(()=>PB.ctx?.state==='running'&&PB.state.scene>=0);await p.evaluate(()=>PB.cancel());
  const out=await p.evaluate(async()=>{
    const wait=s=>new Promise(r=>setTimeout(r,s*1000)),S=PB.state,held=PB.held,o={rounds:[]};await PB.need([...PB.chapterSounds(5)]);
    for(let go=0;go<3;go++){
      S.world={part:'a',phase:'x'};let done=false;PB.threeDoors().then(()=>done=true,e=>o.error=String(e));await wait(.2);const q=S.world.doors,K=['L','F','R'],r={roles:q.roles.join(),real:!!PB.acoustics.active};
      const ready=async()=>{for(let i=0;i<300&&S.mode!=='doors';i++)await wait(.05);};await ready();
      const heard=()=>{const s=[...PB.srcs].find(s=>s.n==='husk');return s?.heard?[+s.heard.g.toFixed(3),Math.round(s.heard.cut)]:null;};
      const who=K[q.roles.indexOf('someone')],i=K.indexOf(who);r.shut=heard();
      // A crack, a listen, and shut again
      held[who]=true;while(q.open[i]<.45)await wait(.02);r.crack=heard();held[who]=false;while(q.open[i]>0)await wait(.02);r.quiet=q.falls===0;
      held[who]=true;for(let n=0;n<300&&!q.falls;n++)await wait(.05);held[who]=false;r.caught=q.falls;await wait(.6);await ready();
      const small=K[q.roles.indexOf('small')];held[small]=true;while(S.mode==='doors')await wait(.03);held[small]=false;await wait(.6);await ready();r.cupboard=q.falls===1&&!done;
      held[q.right]=true;for(let n=0;n<300&&!done;n++)await wait(.05);held[q.right]=false;r.through=done;r.left=!PB.acoustics.active;o.rounds.push(r);await wait(.5);
    }
    return o;});
  console.log(JSON.stringify(out));assert.deepEqual(errors,[]);assert(!out.error&&out.rounds.every(r=>r.real&&r.quiet&&r.caught===1&&r.cupboard&&r.through&&r.left));console.log('PASS the three doors');await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
