/* Records a playthrough by the test player, faster than life, straight from the game's own sound.
   node stealth/tests/record.js OUT.wav LEVELS SEED        needs playwright and Chrome */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),cp=require('child_process');
const [,,out='/tmp/hush.wav',which='0',seed='1']=process.argv,site=path.join(__dirname,'../site');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0],f=p==='/extra.js'?process.env.EXTRA||path.join(site,'none.js'):p==='/play.js'?path.join(__dirname,'play.js'):p.startsWith('/pb3d/')?path.join(__dirname,'../..',p):path.join(site,p==='/'?'index.html':path.basename(p));
  if(p==='/blank'){r.writeHead(200,{'content-type':'text/html'});return r.end('<title>rec</title>'+['pb3d/pb3d.js','pb3d/world.js','pb3d/rain.js','world.js','sound.js','data.js','game.js','levels.js','play.js',...(process.env.EXTRA?['extra.js']:[])].map(x=>`<script src="/${x}"></script>`).join(''));}
  fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(b);});});
srv.listen(0,async()=>{
  const b=await chromium.launch({args:['--js-flags=--max-old-space-size=4096']}),page=await b.newPage();page.on('console',m=>console.log(m.text()));page.on('pageerror',e=>{console.log('PAGE',e.stack);process.exit(1);});
  await page.goto(`http://localhost:${srv.address().port}/blank`);
  const pcm=fs.openSync(out+'.pcm','w');await page.exposeFunction('chunk',s=>{fs.writeSync(pcm,Buffer.from(s,'base64'));});
  const log=await page.evaluate(async({list,seed,bot,tour})=>{
    const D=HUSH_DATA,all=new Uint8Array(D.size);let o=0;for(const p of D.parts){const b=new Uint8Array(await(await fetch('/'+p)).arrayBuffer());all.set(b,o);o+=b.length;}
    const dc=new OfflineAudioContext(2,48000,48000),clips={};for(const [n,[at,len,loop]] of Object.entries(D.index)){const b=await dc.decodeAudioData(all.buffer.slice(at,at+len));if(loop)b.loop=loop;clips[n]=b;}
    if(tour){ // a few seconds in the middle of every room: some steps and a click, nobody else there
      const levels=Hush.levels.splice(0);list.forEach(i=>{const L=levels[i].make();for(const r in L.rooms){const R=L.rooms[r];if(L.doors.every(d=>d.a!==r&&d.b!==r||d.locked))continue;
        Hush.levels.push({title:i+'.'+r,make(){const L=levels[i].make();let x=(R.x[0]+R.x[1])/2,z=(R.z[0]+R.z[1])/2;if(R.z[1]-R.z[0]>40)z=R.z[1]-9;const w=new W.World(L);while(!w.free(x,z)){x+=.4;z+=.3;}
          L.start=[x,z+.8>R.z[1]?z:z+.8,0];if(!w.free(L.start[0],L.start[1]))L.start=[x,z,0];L.guards=[];L.items=[];L.tick=null;L.way=null;for(const m of L.masks||[]){m.level=0;m.update=null;}L.script=async g=>{await g.wait(.6);g.keys.F=true;await g.wait(2.2);g.keys.F=false;await g.wait(.5);g.click();await g.wait(3);g.done();};return L;}});}});
      list=Hush.levels.map((_,i)=>i);}
    let store={},heard=[...(list[0]>0?['d_lean','h_again']:[])],logs=[],base=0;
    for(const i of list){
      const max=tour?12:900,ctx=new OfflineAudioContext(2,48000*max,48000),M=await Snd.create(ctx,clips,{seats:true});W.seed(seed*7919+i);
      if(!tour)console.log('traced rooms',(Snd.traced||[]).length);const g=new Hush.Game({mixer:M,lines:D.lines,store:{...store,heard},caption:(who,text)=>logs.push({t:base+g.t,cap:who+': '+text})}),bot0=new Player(g,bot);let end=0,err=null;
      g.load(i).then(()=>end=g.t+1.7,e=>{err=e;end=g.t;});
      const dt=1536/48000,t0=performance.now();let stopAt;
      const buf=await new Promise(async(ok,no)=>{
        const step=async()=>{for(let q=0;q<6;q++)await null;if(err)console.log('ERR',err.stack);if(!end){if(!tour)bot0.update(dt);}else M.offT=1;g.frame(dt);for(let q=0;q<6;q++)await null;
          const next=ctx.currentTime+dt;if(end&&g.t>=end||next>=max-1){stopAt=ctx.currentTime;ok(null);return;}
          ctx.suspend(next).then(step);ctx.resume();};
        ctx.suspend(0).then(step);const w=ctx.createScriptProcessor?null:null;
        // The sound is tapped as it is made, so a level can stop when it is over.
        await new Promise(r=>setTimeout(r,150));/* the engine asks for a moment before drawing starts */ctx.startRendering().then(b=>ok(b),no);window.fin=()=>ctx.resume();
      });
      // Let it run dry and keep what was played.
      const whole=buf||await new Promise(r=>{ctx.oncomplete=e=>r(e.renderedBuffer);for(const s of [...M.srcs])s.stop(.01);M.sum.disconnect();ctx.resume();});
      const n=Math.floor((stopAt||max)*48000),L=whole.getChannelData(0),R=whole.getChannelData(1);
      for(let p=0;p<n;p+=48000*5){const m=Math.min(n-p,48000*5),f=new Float32Array(m*2);for(let q=0;q<m;q++){f[q*2]=L[p+q];f[q*2+1]=R[p+q];}const u=new Uint8Array(f.buffer);let s='';for(let q=0;q<u.length;q+=32768)s+=String.fromCharCode.apply(null,u.subarray(q,q+32768));await chunk(btoa(s));}
      logs.push({level:i,title:Hush.levels[i].title,start:base,len:n/48000,falls:g.falls,done:!!end&&!err,missing:[...(M.missing||[])]});for(const x of g.log)logs.push({...x,t:x.t+base});
      console.log('level',i,'took',((performance.now()-t0)/1000).toFixed(0)+'s for',(n/48000).toFixed(0)+'s, caught',g.falls,end?'':'NOT FINISHED',[...(M.missing||[])].join());
      base+=n/48000;store={stones:g.store.stones,boots:g.store.boots};heard=g.store.heard||[];
    }
    return logs;
  },{list:which.split(',').map(Number),seed:+seed,bot:JSON.parse(process.env.BOT||'{}'),tour:!!process.env.TOUR});
  fs.closeSync(pcm);fs.writeFileSync(out.replace(/\.wav$/,'')+'.json',JSON.stringify(log));
  cp.execFileSync('ffmpeg',['-v','error','-y','-f','f32le','-ar','48000','-ac','2','-i',out+'.pcm','-c:a','pcm_s24le',out]);fs.unlinkSync(out+'.pcm');
  await b.close();srv.close();
});
