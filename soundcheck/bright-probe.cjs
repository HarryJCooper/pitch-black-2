/* One bare click in every place of a game, so that bright.py can compare each echo with real rooms.
     node soundcheck/bright-probe.cjs ep2|pong|hush REPO OUT [part-of-name]      writes OUT.f32 (48 kHz stereo) and OUT.json
   The click takes the place of an ordinary sound of the game, so it goes through everything that sound would. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('fs'),path=require('path'),cp=require('child_process');
const [,,game,repo,out,only='']=process.argv,R=path.resolve(repo),P=22000+Math.floor(Math.random()*8000);
if(game==='hush'){ // the stealth version records itself faster than life: its own tour of every room, with every sound but the click silent
  let s=fs.readFileSync(path.join(R,'stealth/tests/record.js'),'utf8');
  const put=(a,b)=>{if(!s.includes(a))throw Error('record.js has changed: '+a);s=s.replace(a,b);};
  put('if(tour){',`for(const n in clips){const b=dc.createBuffer(1,n==='click'?4800:480,48000);if(n==='click')b.getChannelData(0)[240]=1;clips[n]=b;}if(tour){`);
  put('await g.wait(.6);g.keys.F=true;await g.wait(2.2);g.keys.F=false;await g.wait(.5);g.click();await g.wait(3)','await g.wait(1);g.click();await g.wait(8)');
  s=s.replace(/path\.join\(__dirname/g,`path.join(${JSON.stringify(path.join(R,'stealth/tests'))}`).replace("require('playwright')",'require(process.env.PLAYWRIGHT_MODULE||\'playwright\')');
  const f=out+'-record.js',list=only?only.split(','):[...Array(12).keys()],rows=[],all=fs.openSync(out+'.f32','w');fs.writeFileSync(f,s);let at=0;
  (async()=>{const go=async i=>{await new Promise((ok,no)=>cp.spawn('node',[f,`${out}-${i}.wav`,String(i),'1'],{stdio:['ignore','inherit','inherit'],env:{...process.env,TOUR:'1'}}).on('exit',c=>c?no(Error('part '+i)):ok()));};
    const q=[...list];await Promise.all([0,1].map(async()=>{while(q.length)await go(q.shift());}));
    for(const i of list){const w=`${out}-${i}.wav`,b=cp.execFileSync('ffmpeg',['-v','error','-i',w,'-f','f32le','-'],{maxBuffer:4e9});fs.writeSync(all,b);
      for(const r of JSON.parse(fs.readFileSync(w.replace(/wav$/,'json'))))if('title' in r)rows.push({name:r.title,at:at+r.start+.7,secs:r.len-.8});at+=b.length/384000;fs.unlinkSync(w);fs.unlinkSync(w.replace(/wav$/,'json'));}
    fs.unlinkSync(f);fs.writeFileSync(out+'.json',JSON.stringify(rows));console.log(rows.length,'places');})();
  return;
}
(async()=>{
  const srv=cp.spawn('node',game==='pong'?[path.join(R,'tests/play/server.cjs')]:[path.join(R,'pass8/serve.cjs'),P],{stdio:'ignore',env:{...process.env,PORT:P}});await new Promise(r=>setTimeout(r,1200));
  const url=process.env.GAME_URL||`http://127.0.0.1:${game==='pong'?53950:P}/`;
  const b=await chromium.launch({...(process.env.PLAYWRIGHT_BROWSERS_PATH?{}:{channel:'chrome'}),headless:true,args:['--autoplay-policy=no-user-gesture-required']}),p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
  const fd=fs.openSync(out+'.f32','w');await p.exposeBinding('chunk',(_,x)=>{fs.writeSync(fd,Buffer.from(x,'base64'));});
  await p.addInitScript(()=>{
    const A=window.AudioContext;window.AudioContext=class extends A{constructor(o){super({...o,sampleRate:48000});}};
    // While clickOn is set, whatever is about to be played is one bare click.
    const d=Object.getOwnPropertyDescriptor(AudioBufferSourceNode.prototype,'buffer');
    Object.defineProperty(AudioBufferSourceNode.prototype,'buffer',{...d,set(v){if(window.clickOn&&v){v=this.context.createBuffer(1,4800,48000);v.getChannelData(0)[240]=1;}d.set.call(this,v);}});
    const conn=AudioNode.prototype.connect;let on=0;
    AudioNode.prototype.connect=function(to,...a){const r=conn.call(this,to,...a);
      if(!on&&to instanceof AudioDestinationNode&&this instanceof WaveShaperNode){on=1;const c=this.context,node=this;
        const code=`registerProcessor('cap',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(48000);this.n=0}process([i]){const l=i[0],r=i[1]||l;if(this.t===undefined){this.t=currentTime;this.port.postMessage(this.t)}for(let k=0;k<128;k++){this.b[this.n++]=l?l[k]:0;this.b[this.n++]=r?r[k]:0}if(this.n>=48000){this.port.postMessage(this.b.slice());this.n=0}return true}})`;
        window.capReady=c.audioWorklet.addModule(URL.createObjectURL(new Blob([code],{type:'application/javascript'}))).then(()=>{
          const w=new AudioWorkletNode(c,'cap',{outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'}),z=c.createGain();z.gain.value=0;conn.call(node,w);conn.call(w,z);conn.call(z,c.destination);
          w.port.onmessage=({data})=>{if(typeof data==='number'){window.capAt=data;return;}const y=new Uint8Array(data.buffer);let s='';for(let i=0;i<y.length;i+=8192)s+=String.fromCharCode(...y.subarray(i,i+8192));chunk(btoa(s));};});}
      return r;};
  });
  await p.goto(url);
  let rows;
  if(game==='pong'){
    await p.waitForFunction(()=>window.AP?.startMode&&!document.querySelector('#begin').disabled,{},{timeout:60000});
    rows=await p.evaluate(async only=>{const o=[],ids=Object.keys(PB.spaces.all).filter(k=>k.includes(only));await PB.start();await capReady;await PB.warm(['thud0','twack'],true);
      for(const id of ids){PB.setSpace(id);await PB.wait(1.2);
        for(const [what,n,q] of [['yours','thud0',{x:0,z:-.72,y:-.11,g:.84,wet:.09}],['theirs','twack',{x:0,z:-3.55,g:1.07,wet:.26}]]){const at=PB.ctx.currentTime;clickOn=true;fx(n,q);clickOn=false;await PB.wait(6.5);o.push({name:id+' '+what,at:at-capAt,secs:6});}}
      await new Promise(r=>setTimeout(r,1500));return o;},only);
  }else{
    const rooms=[],seen=new Set();for(const f of fs.readdirSync(R).filter(f=>/^(game|epic-part-.)\.js$/.test(f))){const s=fs.readFileSync(path.join(R,f),'utf8');
      for(const m of s.matchAll(/room:\[([\d.,\s]+)\]/g)){const a=s.lastIndexOf('{',m.index),z=s.indexOf('}',m.index),t=s.slice(a,z),n=t.match(/name:\s*(?:'([^']*)'|"([^"]*)"|`([^`]*)`)/),w=t.match(/stepWet:([\d.]+)/);if(!n)continue;const k=(n[1]||n[2]||n[3]);if(seen.has(k+m[1]))continue;seen.add(k+m[1]);rooms.push({name:k,room:m[1].split(',').map(Number),wet:w?+w[1]:.26});}}
    for(const [place,x,z,name] of [['nave-patrol',0,-24,'Great nave'],['nave-porch',0,0,'Vestibule'],['nave-patrol',2,-42,'Side chapel'],['crypt-gallery',11,-2,'Names gallery'],['crypt-cistern',0,0,'Cistern'],['bells-passage',0,-11,'Bell shaft'],['nave-porch',0,-15,'Processional gate'],['nave-porch',8,-8,'Candle chapel'],['nave-patrol',0,-4,'Gallery']])rooms.push({name:'* '+name,place,x,z,wet:.26});
    await p.waitForFunction(()=>typeof PB!=='undefined'&&PB.scenes?.length&&/ready/i.test(document.getElementById('ready')?.textContent||''),{},{timeout:60000});
    rows=await p.evaluate(async list=>{const o=[],wait=s=>new Promise(r=>setTimeout(r,s*1000));await PB.start();await capReady;await PB.need(['st_stone0']);PB.map=null;PB.me.x=PB.me.z=PB.me.h=0;
      for(const r of list){if(r.place){PB.me.x=r.x;PB.me.z=r.z;const how={rects:r.rects||[],moved:()=>0,far:true,len:12};await PB.acoustics?.ready?.(r.place,how);if(!PB.acoustics?.enter(r.place,how))continue;}else{PB.acoustics?.leave();PB.me.x=PB.me.z=0;PB.setRoom(...r.room);}
        await wait(1.6);const at=PB.ctx.currentTime;clickOn=true;PB.play('st_stone0',{fix:true,mode:'poi',ownFoot:true,invariant:true,x:0,y:-1.5,z:-.1,ref:3.4,wet:Math.min(.49,r.wet*.89),g:1});clickOn=false;
        const secs=r.place?7:Math.min(7,1.5+(PB.roomNow?.[0]||3));await wait(secs);o.push({name:r.name,at:at-capAt,secs:secs-.3,room:r.room});}
      await wait(1.2);return o;},rooms.filter(r=>r.name.includes(only)));
  }
  fs.writeFileSync(out+'.json',JSON.stringify(rows));console.log(rows.length,'places');await b.close();srv.kill();process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
