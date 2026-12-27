// Plays one stretch of the real game, records what leaves the master, and logs every sound with its time.
// node listen.cjs <scene> <out> [seconds] [wrong|right]
const {chromium}=require('../tests/pw.cjs'),fs=require('fs'),path=require('path');
const [,,scene,out,secs='75',how='right',solo='']=process.argv;process.chdir(path.resolve(__dirname,'..'));
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});const pg=await b.newPage({viewport:{width:375,height:667}});
const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('console',m=>{if(['error','warning'].includes(m.type()))errs.push(m.text())});
const fd=fs.openSync(out+'.pcm','w');await pg.exposeBinding('qaAudioChunk',(_,s,b64)=>{fs.writeSync(fd,Buffer.from(b64,'base64'));});await pg.addInitScript({path:'tests/epic-record-init.js'});
for(const k of ['a','b','c','d'])await pg.addInitScript({path:'tests/epic-'+k+'-driver.js'});
await pg.goto('http://127.0.0.1:8771/');await pg.waitForFunction(()=>document.getElementById('ready').textContent==='Sound ready',{},{timeout:60000});
await pg.locator('#begin,#start,button').first().click().catch(()=>{});
await pg.evaluate(async([i])=>{await PB.start();PB.go(i);},[+scene]);
await pg.evaluate(([how,solo,scene,slow])=>{const G=PB.state,seen=new WeakSet(),log=window.LOG=[];let picked=0,last=0,t0=PB.now(),mode='';const key={L:'ArrowLeft',R:'ArrowRight',F:'ArrowUp',I:'e',Z:' '};
 const ev=(k,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key:key[k],code:key[k],bubbles:true}));const set=(k,on)=>{if(!!PB.held[k]!==on)ev(k,on);};
 setInterval(()=>{const t=PB.now();for(const s of PB.srcs)if(!seen.has(s)){seen.add(s);log.push([+(t-t0).toFixed(2),s.asset||s.n,+s.x.toFixed(1),+s.z.toFixed(1),+(+s.g).toFixed(2),s.mode,G.mode,+(s.dur||0).toFixed(2)]);
   if(G.mode==='ride'&&s.n==='mega'){const good=s.x<0?'R':'L',bad=s.x<0?'L':'R';setTimeout(()=>{const k=how==='wrong'?bad:good;ev(k,true);ev(k,false);},650);}}
  if(solo){for(const s of PB.srcs)if(!new RegExp(solo).test(s.n)&&s.vol){s.g=0;s.vol.gain.cancelScheduledValues(0);s.vol.gain.value=0;}}
  if(G.mode!==mode){mode=G.mode;log.push([+(t-t0).toFixed(2),'MODE '+mode]);}
  if(mode!=='choice')picked=t;if(mode==='choice'&&t-last>1.2&&t-picked>slow){last=t;ev('L',true);ev('L',false);}
  const w=G.world,d=w?.part&&window.epicQADrivers?.[w.part];
  if(mode==='walk'&&G.goal){const g=G.nav||G.goal;if(G.goal.confirm&&PB.rel(G.goal.x,G.goal.z).d<G.goal.confirmRadius-.1){set('F',false);if(t-last>.5){last=t;ev('I',true);ev('I',false);}return;}const p=PB.rel(g.x,g.z),al=Math.abs(p.a)<.12;set('F',al);set('L',p.a<-.12);set('R',p.a>.12);}else{for(const k of 'FLR')if(PB.held[k]&&mode==='none')set(k,false);}
 },30);},[how,solo,+scene,+(process.env.SLOW||0)]);
const end=Date.now()+secs*1000;let first=+scene;while(Date.now()<end){await pg.waitForTimeout(500);const s=await pg.evaluate(()=>PB.state.scene);if(s!==first)break;}
const meta=await pg.evaluate(()=>window.qaFinishAudio());fs.writeFileSync(out+'.json',JSON.stringify({meta,errs,log:await pg.evaluate(()=>window.LOG)}));fs.closeSync(fd);console.log(out,meta.frames/meta.rate,'s errors',JSON.stringify(errs.slice(0,6)));setTimeout(()=>process.exit(0),1500);await b.close();process.exit(0);})().catch(e=>{console.error(e);process.exit(1)});
