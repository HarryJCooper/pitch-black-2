/* Three doors, a drip behind each. How long does it go on for, through the crack, behind the big room and behind the cupboard?
   node pass8/serve.cjs 8765 &   node tests/crack.cjs */
const {chromium}=require('./pw.cjs'),assert=require('assert');
(async()=>{
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']}),p=await b.newPage();
  await p.goto(process.env.GAME_URL||'http://127.0.0.1:8765');await p.waitForFunction(()=>typeof PB!=='undefined'&&PB.scenes?.length&&document.getElementById('ready').textContent==='Sound ready',null,{timeout:60000});
  await p.getByRole('button',{name:'Play',exact:true}).click();await p.waitForFunction(()=>PB.ctx?.state==='running'&&PB.state.scene>=0);await p.evaluate(()=>PB.cancel());
  const out=await p.evaluate(async()=>{
    const wait=s=>new Promise(r=>setTimeout(r,s*1000)),S=PB.state,held=PB.held,c=PB.ctx,o=[];
    await c.audioWorklet.addModule(URL.createObjectURL(new Blob(['registerProcessor("tap",class extends AudioWorkletProcessor{process([i]){if(i[0])this.port.postMessage([i[0].slice(),(i[1]||i[0]).slice()]);return true}})'],{type:'text/javascript'})));
    await PB.need([...PB.chapterSounds(5)]);S.world={part:'a',phase:'x'};PB.threeDoors().catch(()=>{});for(let i=0;i<300&&S.mode!=='doors';i++)await wait(.05);
    const q=S.world.doors,K=['L','F','R'];
    for(const role of ['big','small']){
      const i=q.roles.indexOf(role);held[K[i]]=true;for(let k=0;k<200&&q.open[i]<.45;k++)await wait(.02);
      const curves=[];
      for(let n=0;n<6;n++){
        q.open[i]=.48;const seen=new Set(PB.srcs);let d=null;for(let k=0;k<400&&!d;k++){d=[...PB.srcs].find(s=>!seen.has(s)&&/^drip/.test(s.n));if(!d)await wait(.005);}
        const tap=new AudioWorkletNode(c,'tap'),all=[];tap.port.onmessage=e=>all.push(e.data);PB.mixer.master.connect(tap);await wait(.9);PB.mixer.master.disconnect(tap);
        const e=[],step=Math.round(c.sampleRate*.1/128);for(let a=0;a+step<=all.length;a+=step){let s=0,l=0,h=0;for(const m of all.slice(a,a+step))for(const v of m[0]){l+=.08*(v-l);h=v-l;s+=h*h;}e.push(s/step/128);}
        curves.push(e);}
      held[K[i]]=false;await wait(1.2);
      const len=Math.min(...curves.map(x=>x.length)),m=[...Array(len)].map((_,j)=>+(10*Math.log10(curves.reduce((a,x)=>a+x[j],0)/curves.length+1e-12)).toFixed(1));
      o.push({role,every100ms:m});}
    return o;});
  for(const r of out)console.log(JSON.stringify(r));await b.close();
  const late=r=>r.every100ms[4]-Math.max(...r.every100ms.slice(0,2));
  const gap=late(out[0])-late(out[1]);console.log('the big room holds on to a drip',gap.toFixed(1),'dB more than the cupboard');assert(gap>5,'the two rooms sound alike');
})().catch(e=>{console.error(e);process.exit(1);});
