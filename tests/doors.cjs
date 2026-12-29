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
      S.world={part:'a',phase:'x'};let done=false;PB.threeDoors().then(()=>done=true,e=>o.error=String(e));for(let i=0;i<200&&!S.world.doors;i++)await wait(.05);const q=S.world.doors,K=['L','F','R'],r={roles:q.roles.join(),real:!!PB.acoustics.active};
      const ready=async()=>{for(let i=0;i<300&&S.mode!=='doors';i++)await wait(.05);};await ready();
      const heard=()=>{const s=[...PB.srcs].find(s=>s.n==='husk');return s?.heard?[+s.heard.g.toFixed(3),Math.round(s.heard.cut)]:null;};
      const who=K[q.roles.indexOf('someone')],i=K.indexOf(who);r.shut=heard();
      // A crack, a listen, and shut again
      held[who]=true;while(q.open[i]<.45)await wait(.02);r.crack=heard();held[who]=false;while(q.open[i]>0)await wait(.02);r.quiet=q.falls===0;
      held[who]=true;for(let n=0;n<300&&!q.falls;n++)await wait(.05);held[who]=false;r.caught=q.falls;await wait(.6);await ready();
      const small=K[q.roles.indexOf('small')];held[small]=true;while(S.mode==='doors')await wait(.03);held[small]=false;await wait(.6);await ready();r.cupboard=q.falls===1&&!done;
      held[q.right]=true;for(let n=0;n<300&&!done;n++)await wait(.05);held[q.right]=false;r.through=done;r.left=!PB.acoustics.active;o.rounds.push(r);await wait(.5);
    }
    // Caught twice: somebody says how to tell the rooms apart, and it can be heard over them
    const line=async(id,go)=>{let seen=null;const w=setInterval(()=>{const s=[...PB.srcs].find(s=>s.n==='v_'+id);if(s)seen={dur:+s.dur.toFixed(1),g:+s.g.toFixed(2)};},50);try{await go();}finally{clearInterval(w);}return seen;};
    S.world={part:'a',phase:'x'};const run=PB.threeDoors().catch(()=>{});for(let i=0;i<200&&!S.world.doors;i++)await wait(.05);const q=S.world.doors,K=['L','F','R'],who=K[q.roles.indexOf('someone')];
    o.again=await line('nr_three_again',async()=>{for(let k=0;k<2;k++){for(let i=0;i<300&&S.mode!=='doors';i++)await wait(.05);held[who]=true;for(let i=0;i<300&&q.falls<=k;i++)await wait(.05);held[who]=false;}await wait(4);});PB.cancel();await wait(.6);
    S.world={part:'a',phase:'x'};await PB.need([...PB.hinges,'ep_bell_air']);PB.easeDoor({near:{room:[.6,.3,2400,.012],surface:'wood'},far:{room:[2,.4,3000,.03]},posts:[{x:-1.5,z:-6},{x:1.5,z:-8}],cover:{sound:'ep_bell_air',x:2,z:-16,ring:.2,every:[60,61]}}).catch(()=>{});await wait(.3);const d=S.world.door;
    o.hinge=await line('nr_door_hinge',async()=>{for(let i=0;i<1400&&d.falls<2;i++){held.F=S.mode==='ease-door';await wait(.05);}held.F=false;await wait(5);});o.slams=d.falls;PB.cancel();
    return o;});
  console.log(JSON.stringify(out));assert.deepEqual(errors.filter(e=>e!=='Stop'),[]);assert(!out.error&&out.rounds.every(r=>r.real&&r.quiet&&r.caught===1&&r.cupboard&&r.through&&r.left));assert(out.again,'nobody explains the three doors');assert(out.hinge,'nobody explains the hinges');console.log('PASS the three doors');await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
