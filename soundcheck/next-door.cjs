/* Does the ring of a room come on through a doorway in the game as it does in the engine alone?
     node soundcheck/next-door.cjs ep2 REPO OUT [part-of-place]     then python3 soundcheck/next-door.py OUT
   One bare click in every room beside the one you stand in, played by the game's own code, and the same click by the engine alone. A game that keeps its own list of sounds can leave the engine unaware of them, and then the next room falls silent. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('fs'),path=require('path'),cp=require('child_process');
const [,,game,repo,out,only='']=process.argv,R=path.resolve(repo),P=22000+Math.floor(Math.random()*8000);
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
  await p.waitForFunction(()=>typeof PB!=='undefined'&&PB.scenes?.length&&/ready/i.test(document.getElementById('ready')?.textContent||''),{},{timeout:60000});
  rows=await p.evaluate(async only=>{const o=[],wait=s=>new Promise(r=>setTimeout(r,s*1000));let map=null;const L=PBWorld.World.prototype.load;PBWorld.World.prototype.load=function(m){if(m?.rooms)map=m;return L.call(this,m)};
    await PB.start();await capReady;await PB.need(['st_stone0']);PB.map=null;PB.me.x=PB.me.z=PB.me.h=0;
    const mid=r=>({x:(r.x[0]+r.x[1])/2,z:(r.z[0]+r.z[1])/2});
    for(const place of ['nave-patrol','bells-passage']/* the places whose maps can be entered without playing up to them */.filter(n=>n.includes(only))){const how={rects:[],moved:()=>0,len:12};await PB.acoustics.ready?.(place,how);if(!PB.acoustics.enter(place,how))continue;const m=map,S=PB.acoustics.world.space;
      for(const d of S.doors)for(const [me,it] of [[d.a,d.b],[d.b,d.a]]){const A=S.rooms.find(r=>r.id===(me.id??me)),B=S.rooms.find(r=>r.id===(it.id??it));if(!A||!B)continue;
        /* 2 m inside each room, on the far side of the opening, or its middle where it is smaller */
        const pt=r=>{const c=mid(r),l=Math.hypot(c.x-d.x,c.z-d.z)||1,k=Math.min(1,2/l);return{x:d.x+(c.x-d.x)*k,z:d.z+(c.z-d.z)*k}},a=pt(A),b=pt(B);
        PB.me.x=a.x;PB.me.z=a.z;await wait(3.2);const at=PB.ctx.currentTime;clickOn=true;PB.play('st_stone0',{fix:false,mode:'poi',ownFoot:false,invariant:true,x:b.x,z:b.z,y:0,ref:1,wet:.26,g:1});clickOn=false;await wait(3.3);
        const W=PB.acoustics.world,links=[...W.coupled?.get(B)||W.coupled?.get(W.space.rooms.find(r=>r.id===B.id))||[]].length;
        o.push({name:place+': in '+A.id+', click in '+B.id,at:at-capAt,secs:3,links,map:m,a,b})}}
    await wait(1.2);return o},only);
  /* the same clicks by the engine alone, told of every sound itself */
  for(const [i,r] of rows.entries()){const y=await p.evaluate(async({map,a,b})=>{const c=new OfflineAudioContext(2,48000*4,48000),w=await PBWorld.create(c,{push:0,barriers:0});await w.prepare(map);w.load(map);w.listener(a.x,a.z,0);w.frame(1/60);
      const B=c.createBuffer(1,4800,48000);B.getChannelData(0)[240]=1;for(let i=1;i<220;i++){const t=Math.round(i*800/128)*128/48000;if(t<3.9)c.suspend(t).then(()=>{if(i===30)w.play(B,{x:b.x,z:b.z,ref:1,y:1.5});w.frame(1/60);c.resume()})}
      const q=await c.startRendering(),l=q.getChannelData(0),k=q.getChannelData(1),O=new Float32Array(2*l.length);for(let i=0;i<l.length;i++){O[2*i]=l[i];O[2*i+1]=k[i]}const u=new Uint8Array(O.buffer);let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)},r);
    fs.writeFileSync(out+'-engine-'+i+'.f32',Buffer.from(y,'base64'));delete r.map}
  fs.writeFileSync(out+'.json',JSON.stringify(rows));console.log(rows.length,'places');await b.close();srv.kill();process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
