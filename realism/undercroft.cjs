/* What a walk costs: a test player plays the opening of Follow the Listener, and each ten seconds of it is timed as it is worked out, faster than life.
     git worktree add /tmp/listener origin/listener-true        the game, as it was on 30 December 2026
     node realism/undercroft.cjs /tmp/listener [seconds, 290] [--live] ENGINE [ENGINE...]        each ENGINE is a folder with pb3d in it
   Engines run side by side, two at most and nothing else on the machine, so both have the same luck. Each line: seconds of work per ten seconds of sound, then rooms awake. Runs of the same engine differ by 2 or 3%.
   --live: sounds go into a room as they do in a game, through the room's own player. Without it they go in as in a recording made faster than life, through the browser's filters, which takes nearly twice the work. For cost only: made this way, what a room is told can come after the sound
   needs playwright and Chrome (PLAYWRIGHT_MODULE says where, if it isn't found) */
'use strict';
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),http=require('http'),fs=require('fs'),path=require('path');
const live=process.argv.includes('--live');let [game,...engines]=process.argv.slice(2).filter(a=>a!=='--live');const T=/^\d+$/.test(engines[0]||'')?+engines.shift():290;
if(!game||!engines.length||engines.length>2){console.log('node realism/undercroft.cjs GAME [SECONDS] [--live] ENGINE [ENGINE]');process.exit(2)}
const site=path.join(game,'stealth/site'),types={'.html':'text/html','.js':'text/javascript','.wasm':'application/wasm'};
const JS=['pb3d/pb3d.js','pb3d/world.js','pb3d/rain.js','world.js','sound.js','data.js','game.js','levels.js','play.js'];
async function run(engine){
  const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0],f=p==='/play.js'?path.join(game,'stealth/tests/play.js'):p.startsWith('/pb3d/')?path.join(engine,p):path.join(site,path.basename(p));
    if(p==='/blank'){r.writeHead(200,{'content-type':'text/html'});return r.end(JS.map(x=>`<script src="/${x}"></script>`).join(''))}
    fs.readFile(f,(e,b)=>{if(live&&p==='/pb3d/world.js'){const t=String(b),n=t.replace('seats=!ctx.startRendering','seats=true');if(n===t)throw new Error('--live: this engine has no `seats` to turn on');b=Buffer.from(n)}r.writeHead(e?404:200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(b)})});
  await new Promise(ok=>srv.listen(0,ok));const b=await chromium.launch({args:['--js-flags=--max-old-space-size=4096']}),page=await b.newPage();
  const rows=[];await page.exposeFunction('row',(s,wall,js,on,of,ids)=>{rows.push({s,wall,js,on,of,ids})});
  const bad=new Promise((_,no)=>page.on('pageerror',no));await page.goto(`http://localhost:${srv.address().port}/blank`);
  await Promise.race([bad,page.evaluate(async T=>{
    const D=HUSH_DATA,all=new Uint8Array(D.size);let o=0;for(const p of D.parts){const b=new Uint8Array(await(await fetch('/'+p)).arrayBuffer());all.set(b,o);o+=b.length}
    const dc=new OfflineAudioContext(2,48000,48000),clips={};for(const [n,[at,len,loop]] of Object.entries(D.index)){const b=await dc.decodeAudioData(all.buffer.slice(at,at+len));if(loop)b.loop=loop;clips[n]=b}
    const ctx=new OfflineAudioContext(2,48000*T,48000),M=await Snd.create(ctx,clips);W.seed(7919);const g=new Hush.Game({mixer:M,lines:D.lines,store:{heard:[]},caption(){}}),bot=new Player(g,{});let err=null;
    g.load(0).then(()=>{},e=>{err=e});const P=M.pb,due=[],real=window.setTimeout;window.setTimeout=(f,ms=0,...a)=>ms<20?real(f,ms,...a):(due.push([ctx.currentTime+ms/1000,()=>f(...a)]),0);
    const dt=1536/48000;let next=10,last=performance.now(),js=0;
    await new Promise((ok,no)=>{const step=async()=>{const now=ctx.currentTime;for(const q of due.splice(0))if(q[0]<=now)q[1]();else due.push(q);
        if(now>=next){next+=10;const n=performance.now(),on=[...P.rooms.values()].filter(r=>r.on);await row(Math.round(now),(n-last)/1000,js/1000,on.length,P.rooms.size,on.map(r=>r.r.id).join());last=n;js=0}
        const j=performance.now();for(let q=0;q<6;q++)await null;if(err)return no(err);bot.update(dt);g.frame(dt);for(let q=0;q<6;q++)await null;js+=performance.now()-j;
        const t=ctx.currentTime+dt;if(t>=T-1)return ok();ctx.suspend(t).then(step);ctx.resume()};
      ctx.suspend(0).then(step);ctx.startRendering()})},T)]);
  await b.close();srv.close();return rows}
Promise.all(engines.map(run)).then(R=>{
  for(let i=0;i<R[0].length;i++)console.log(String(R[0][i].s).padStart(4)+' s ',R.map(r=>r[i]?`${r[i].wall.toFixed(1).padStart(5)} (scripts ${r[i].js.toFixed(1)})  ${r[i].on} of ${r[i].of} rooms`:'').join('   |   '));
  const sum=r=>r.reduce((a,x)=>a+x.wall,0);console.log('in all',R.map(r=>sum(r).toFixed(0)+' s, heaviest '+Math.max(...r.map(x=>x.wall)).toFixed(1)).join('   |   '));if(R[1])console.log(`second against first ${((sum(R[1])/sum(R[0])-1)*100).toFixed(1)}%`);process.exit()},e=>{console.log(e.stack||e);process.exit(1)});
