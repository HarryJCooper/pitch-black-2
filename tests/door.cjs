/* The heavy door: shut it hides what is beyond, open it doesn't; pushing at the wrong moment is heard, and slams it; it can still be opened after that.
   node pass8/serve.cjs 8772 &   GAME_URL=http://127.0.0.1:8772 node tests/door.cjs */
const {chromium}=require('./pw.cjs'),assert=require('assert');
(async()=>{
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']}),p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.GAME_URL||'http://127.0.0.1:8772');await p.waitForFunction(()=>typeof PB!=='undefined'&&PB.scenes?.length&&document.getElementById('ready').textContent==='Sound ready',null,{timeout:60000});
  await p.getByRole('button',{name:'Play',exact:true}).click();await p.waitForFunction(()=>PB.ctx?.state==='running'&&PB.state.scene>=0);await p.evaluate(()=>PB.cancel());
  const out=await p.evaluate(async()=>{
    const wait=s=>new Promise(r=>setTimeout(r,s*1000));const S=PB.state,held=PB.held;await PB.need([...PB.chapterSounds(7)]);
    S.world={part:'a',phase:'x',area:'x'};const o={levels:[]};let done=false;
    PB.easeDoor({near:{room:[.7,.36,4600,.012],surface:'metal'},far:{room:[2.6,.5,2600,.05],surface:'stone',deep:16},posts:[{x:-3,z:-6},{x:3.2,z:-10}],
      cover:{sound:'ep_waterpump',x:4,z:-8,g:2,on:[3,3],off:[6,6]},beyond:{sound:'ward_clock',x:-1.5,z:-11,g:.9}}).then(()=>done=true,e=>o.error=String(e));
    for(let i=0;i<60&&S.mode!=='ease-door';i++)await wait(.1);
    o.real=!!PB.acoustics.active;const d=S.world.door,clock=()=>[...PB.srcs].find(s=>s.n==='ward_clock')?.heard;
    const note=()=>{const h=clock();o.levels.push([+d.open.toFixed(2),+(h?.g??-1).toFixed(3),Math.round(h?.cut??-1)]);};note();
    // wrong moment: keep pushing while nothing covers it
    for(let i=0;i<200&&!S.world.door.falls;i++){held.F=!d.covered;if(d.wary)o.wary=true;await wait(.05);}
    held.F=false;o.falls=d.falls;o.openAfterSlam=d.open;await wait(2.4);o.back=S.mode;
    for(let i=0;i<900&&!done;i++){held.F=S.mode==='ease-door'&&d.covered&&d.left>.3;if(d.open-o.levels.at(-1)[0]>.2)note();await wait(.05);}
    held.F=false;o.done=done;await wait(.3);o.left=!PB.acoustics.active;o.world=S.world.door;return o;});
  console.log(JSON.stringify(out));assert.deepEqual(errors,[]);assert(out.real&&out.wary&&out.falls===1&&out.openAfterSlam===0&&out.back==='ease-door'&&out.done&&out.left&&!out.error);
  const [first,last]=[out.levels[0],out.levels.at(-1)];assert(last[1]>first[1]*1.5||last[2]>first[2]*2,'the door makes no difference');console.log('PASS the heavy door');await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
