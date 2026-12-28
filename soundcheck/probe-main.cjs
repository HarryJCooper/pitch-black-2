/* Stands in every room episode 2 describes, with nothing else playing: three of the player's own steps, then a slam nearby.
   Shows whether the room settings can be heard.   node soundcheck/probe-main.cjs REPO OUT.pcm      then  python3 soundcheck/probe.py OUT */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('fs'),path=require('path'),cp=require('child_process');
const [,,repo,out]=process.argv,P=22000+Math.floor(Math.random()*8000),R=path.resolve(repo);
// Rooms are written as {name:'…', room:[…], stepWet:…} in the chapters.
const rooms=[],seen=new Set();for(const f of fs.readdirSync(R).filter(f=>/^(game|epic-part-.)\.js$/.test(f))){const s=fs.readFileSync(path.join(R,f),'utf8');
  for(const m of s.matchAll(/room:\[([\d.,\s]+)\]/g)){const a=s.lastIndexOf('{',m.index),z=s.indexOf('}',m.index),t=s.slice(a,z),n=t.match(/name:\s*(?:'([^']*)'|"([^"]*)"|`([^`]*)`)/),w=t.match(/stepWet:([\d.]+)/);if(!n)continue;const k=(n[1]||n[2]||n[3]);if(seen.has(k+m[1]))continue;seen.add(k+m[1]);rooms.push({name:k,file:f,room:m[1].split(',').map(Number),wet:w?+w[1]:.26});}}
// Chapters on the simulated world (pb3d/world-ep2.js) have no such list, so they are visited by place. Skipped where that file is missing.
if(fs.existsSync(path.join(R,'pb3d/world-ep2.js')))for(const [place,x,z,name] of [['nave-porch',0,0,'Vestibule'],['nave-porch',8.5,-8.5,'Candle chapel'],['nave-porch',0,-15,'Processional gate'],['nave-porch',-9,-7,'Service stair'],
  ['nave-patrol',0,-4,'Entrance gallery'],['nave-patrol',0,-24,'Great nave'],['nave-patrol',2,-42,'Side chapel'],['crypt-gallery',0,-4,'Water gallery'],['crypt-gallery',11,-2,'Names gallery'],['crypt-gallery',9,-8.5,'Drainage room'],
  ['crypt-gallery',-11,0,'Sleeping alcove'],['crypt-gallery',-18,-1,'Sluice chamber'],['crypt-gallery',-12,-10.5,'Hidden conduit'],['crypt-cistern',0,0,'Cistern'],['bells-passage',0,-3,'Bell passage, low'],['bells-passage',0,-11,'Bell shaft'],['bells-rail',0,0,'Far rail']])
  rooms.push({name:'* '+name,file:'world',place,x,z,room:[0,0],wet:.26});
(async()=>{
  const srv=cp.spawn('node',[path.join(R,'pass8/serve.cjs'),P],{stdio:'ignore'});await new Promise(r=>setTimeout(r,900));
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']}),N=4,parts=Array.from({length:N},()=>[]);rooms.forEach((r,i)=>parts[i%N].push({...r,i}));const res=[];
  await Promise.all(parts.map(async(list,w)=>{const p=await b.newPage();let fd=fs.openSync(`${out}.${w}`,'w');
    await p.addInitScript("{const A=window.AudioContext;window.AudioContext=class extends A{constructor(o){super({...o,sampleRate:48000})}};}");await p.exposeBinding('qaAudioChunk',(_,s,x)=>{fs.writeSync(fd,Buffer.from(x,'base64'));});await p.addInitScript({path:path.join(R,'tests/epic-record-init.js')});
    await p.goto(`http://127.0.0.1:${P}/`);await p.waitForFunction(()=>typeof PB!=='undefined'&&PB.scenes?.length&&/ready/i.test(document.getElementById('ready')?.textContent||''),{},{timeout:60000});
    const log=await p.evaluate(async list=>{await PB.start();await PB.need(['st_stone0','st_stone1','st_stone2']);const z=PB.now(),o=[],wait=s=>new Promise(r=>setTimeout(r,s*1000));PB.map=null;PB.me.x=PB.me.z=PB.me.h=0;
      for(const r of list){if(r.place){PB.me.x=r.x;PB.me.z=r.z;if(!PB.acoustics.enter(r.place,{rects:[],moved:()=>0,far:true,len:12}))continue;}else{PB.acoustics?.leave();PB.me.x=PB.me.z=0;PB.setRoom(...r.room);}await wait(1.6);const at=[];for(let k=0;k<3;k++){at.push(PB.ctx.currentTime);PB.play('st_stone'+k,{fix:true,mode:'poi',ownFoot:true,invariant:true,x:k%2?.04:-.04,y:-1.5,z:-.1,ref:3.4,wet:Math.min(.49,r.wet*.89),g:1});await wait(1.7);}o.push({...r,at});await wait(.6);}
      await window.qaFinishAudio();return o;},list).catch(e=>{console.log('ERR',e.message);return[]});
    fs.closeSync(fd);log.forEach(x=>res.push({...x,part:w}));}));
  fs.writeFileSync(out+'.json',JSON.stringify(res));console.log(res.length,'rooms');await b.close();srv.kill();process.exit(0);
})();
