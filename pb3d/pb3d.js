/* pb3d 2: measured 3D sound for headphones. README.md has the whole story.
     await PB3D.load(ctx);  const n=PB3D.create(ctx);  source.connect(n.input);  n.connect(ctx.destination);  n.positionX.value=2;
   Metres, seen from the listener: x to the right, y up, z behind. */
'use strict';
const PB3D=(()=>{
  const at=new WeakMap(),base=new URL('.',document.currentScript?.src||location.href),LEVEL=.84;let files,maker;
  /* measured heads: two dummies, then eight people. Everybody starts on H3, FIRST. A model of 136 listeners tells front from back better with H3, H5 or H12 than with the dummies (realism/ears.py). Others are only fetched if somebody picks them */
  const heads=['D1','D2','H7','H10','H12','H13','H15','H20','H3','H5'],kept=new Map();let FIRST=8;
  const file=async f=>{const r=await fetch(new URL(f,base));if(!r.ok)throw new Error(f+' '+r.status);return r.arrayBuffer()},raw=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0)).buffer;
  const get=()=>files||=file('pb3d.wasm').then(w=>[w]).catch(e=>{files=null;throw e});
  const head=i=>{const n=heads[i]||heads[0];if(!kept.has(n))kept.set(n,file('heads/'+n+'.bin').catch(e=>{kept.delete(n);throw e}));return kept.get(n)};
  /* for places that can't serve these files as they are: the program and then as many heads as you like, in the order above, each as base64 */
  const use=a=>{files=Promise.resolve([raw(a[0])]);a.slice(1).forEach((t,i)=>kept.set(heads[i],Promise.resolve(raw(t))));if(!kept.has(heads[FIRST]))FIRST=0};
  const addModule=async ctx=>{const u=new URL('pb3d-worklet.js',base);try{await ctx.audioWorklet.addModule(u)}catch(e){const r=await fetch(u);if(!r.ok)throw e;const b=URL.createObjectURL(new Blob([await r.text()],{type:'text/javascript'}));await ctx.audioWorklet.addModule(b);URL.revokeObjectURL(b)}};
  /* the head's filters are worked out here, off the audio thread, then handed over */
  async function table(rate,{profile=FIRST,ear=1,head:size=1}){const [f,p]=await Promise.all([get(),head(profile).catch(e=>{if(!profile)throw e;return head(0)})]),m=maker||=(async()=>{const x=(await WebAssembly.instantiate(f[0],{})).instance.exports;x._initialize?.();return x})(),x=await m,N=37*72;
    new Float32Array(x.memory.buffer,x.packitd.value,N).set(new Float32Array(p,4,N));new Int16Array(x.memory.buffer,x.pack.value,N*128).set(new Int16Array(p,4+N*4,N*128));x.build(rate,ear,new Float32Array(p,0,1)[0]);x.join(rate,size);return new Float32Array(x.memory.buffer,x.table.value,x.tablesize()).slice()}
  const say=(ctx,m)=>{const s=at.get(ctx);if(!s)return;Object.assign(s.set,m);if(s.up)s.host.port.postMessage(m)};
  // AudioWorkletNodes emit silence for the rest of their life after a
  // processor error. Report a live failure once, scoped to this context.
  function fail(ctx,st){
    if(!st.up||at.get(ctx)!==st||ctx.state==='closed')return;
    st.up=false;at.delete(ctx);
    for(const {v} of st.dest)try{v.disconnect();}catch{}
    try{st.host.disconnect();}catch{}
    st.failed?.(ctx);
  }
  function load(ctx,fitting={},failed){
    if(at.has(ctx))return at.get(ctx).ready;if(!ctx.audioWorklet)return Promise.reject(new Error('This browser has no AudioWorklet'));const st={set:{},dest:[],fit:{profile:FIRST,ear:1,head:1,...fitting}};
    st.ready=(async()=>{const [f,t]=await Promise.all([get(),table(ctx.sampleRate,st.fit),addModule(ctx)]);
      const n=st.host=new AudioWorkletNode(ctx,'pb3d-host',{numberOfInputs:0,numberOfOutputs:5,outputChannelCount:[2,2,2,2,1],processorOptions:{wasm:f[0]}});
      await new Promise((ok,no)=>{const k=setTimeout(()=>no(new Error('The 3D sound took too long to start')),8000);n.port.onmessage=()=>{clearTimeout(k);ok()};n.addEventListener('processorerror',()=>{clearTimeout(k);if(st.up)fail(ctx,st);else no(new Error('The 3D sound could not start'));},{once:true});n.port.postMessage({table:t,head:st.fit.head,ping:1},[t.buffer])});
      const mute=ctx.createGain();mute.gain.value=0;n.connect(mute);n.connect(mute,4);mute.connect(ctx.destination);
      st.up=true;st.failed=failed;n.port.postMessage(st.set);if(st.turn!==undefined)heading(ctx,st.turn,0,true)})();
    at.set(ctx,st);st.ready.catch(()=>at.delete(ctx));return st.ready}
  const ready=ctx=>!!at.get(ctx)?.up;
  /* fit to the player: profile 0 to 9 (see heads), head .85-1.15 (time between the ears), ear .85-1.2 (size of the outer ear) */
  let fits=0;async function fit(ctx,f){const s=at.get(ctx);if(!s)return;Object.assign(s.fit,f);const n=++fits;await s.ready;const t=await table(ctx.sampleRate,s.fit);if(n===fits)s.host.port.postMessage({table:t,head:s.fit.head},[t.buffer])}
  /* the room round the listener: metres to each surface, how much walls and floor give back (0 none, .8 stone), treble kept in Hz. Outdoors: walls 0, floor .5 */
  const ODD=[[.97,-1.2,1.3,-1.6],[1.03,1,-1.5,1.4],[.98,.9,1.2,-1],[1.03,-1,-1,1.6],[1,.6,-.8,-1.2],[1,0,0,0]];
  /* No two real walls are alike, and nobody stands in the very middle of a room. With both sides the same their echoes land together, in both ears at once, and a voice straight ahead is heard twice. So each side is a few per cent nearer or further, and up to 1.6 dB brighter or duller, always the same way */
  function room(ctx,{half=3,left=half,right=half,front=half*1.18,back=half*1.18,up=2.4,down=1.6,walls=.5,floor=walls,hz=7000}={}){const d=[left,right,front,back,up,down];say(ctx,{walls:[...d.map((v,i)=>v*ODD[i][0]),...d.flatMap((_,i)=>[250,1000,4000].map((f,c)=>(i===5?floor:walls)/Math.hypot(1,f/hz)*10**(ODD[i][c+1]/20)))],room:null})}
  /* the same, surface by surface: 6 distances (left, right, front, back, up, down), then for each what it gives back in bass, middle and treble (250 Hz, 1 kHz, 4 kHz), 0 to 1 */
  function walls(ctx,a){say(ctx,{walls:a,room:null})}
  /* which way you face, radians, to the right. It glides there just as the places of sounds do (28 thousandths of a second): the two together say where a sound is in the room, and up to 2.56 the turn came 60 times a second in steps while the sounds glided, so every wall's echo shook as you turned. `ahead` is how much further you will have turned by the time it gets there, `snap` is at once */
  function heading(ctx,h,ahead=0,snap){const s=at.get(ctx);if(!s)return;const p=s.host?.parameters?.get('heading'),t=ctx.currentTime,old=s.turn;s.turn=old===undefined?h:h-2*Math.PI*Math.round((h-old)/(2*Math.PI));if(!p||!s.up)return s.turn;if(old===undefined||snap){p.cancelScheduledValues(t);p.value=s.turn;p.setValueAtTime(s.turn,t)}else p.setTargetAtTime(s.turn+ahead,t,.028);return s.turn}
  /* a tracked head, called as often as there is news of it. The sound glides after it by some 25 thousandths of a second, so it is told where the head is about to be: as far ahead as that, by how fast it turns, and never by more than an eighth of a turn */
  const heads_=new WeakMap,look=(ctx,yaw,pitch=0,roll=0)=>{const to=[yaw,pitch,roll],t=globalThis.performance?.now()/1000||0,was=heads_.get(ctx),now=ctx.startRendering?ctx.currentTime:t,d=was?now-was.t:0;if(was&&d<=0)return say(ctx,{look:to});const turn=v=>v-2*Math.PI*Math.round(v/(2*Math.PI)),rate=was&&d<.12?to.map((v,i)=>was.rate[i]+(turn(v-was.to[i])/d-was.rate[i])*Math.min(1,d/.03)):[0,0,0];heads_.set(ctx,{t:now,to,rate});say(ctx,{look:to.map((v,i)=>v+Math.max(-.8,Math.min(.8,rate[i]*.025)))})},/* how far round a tracked head is just now */looking=ctx=>heads_.get(ctx)?.to[0]||0,echoes=(ctx,n)=>say(ctx,{order:n});
  /* echoes and width leave by a shared path. It follows the first place a sound is connected to, so volume and muffling there still apply */
  function group(st,ctx,d){let g=st.dest.findIndex(e=>e.d===d);if(g<0){if(st.dest.length>3)return 3;g=st.dest.length;const v=ctx.createGain();v.gain.value=LEVEL;st.host.connect(v,g);v.connect(d);st.dest.push({d,v})}return g}
  function create(ctx){
    const st=at.get(ctx);if(!st?.up)return null;const w=new AudioWorkletNode(ctx,'pb3d',{numberOfInputs:1,outputChannelCount:[2],channelCount:1,channelCountMode:'explicit',channelInterpretation:'speakers'}),out=ctx.createGain(),n={pb3d:true,input:w,output:out};
    for(const k of ['positionX','positionY','positionZ','echo','width','travel','still'])n[k]=w.parameters.get(k);out.gain.value=LEVEL;w.connect(out);const turn=w.parameters.get('turn');st.host.connect(turn,4);let dead=false,routed=false;
    w.addEventListener('processorerror',()=>{if(!dead)fail(ctx,st);},{once:true});
    n.connect=(d,...a)=>{if(!routed){routed=true;w.port.postMessage({group:group(st,ctx,d)})}return out.connect(d,...a)};
    n.sides=v=>w.port.postMessage({sides:v}); // 18 numbers: what this sound sends to each surface in bass, middle and treble, next to what it sends to you. 0 where there is nothing to bounce off
    n.rest=()=>w.port.postMessage({rest:1}); // over, but kept for another sound: gives its place up and forgets its walls
    n.disconnect=()=>{if(dead)return;dead=true;setTimeout(()=>{try{w.port.postMessage({end:1});w.disconnect();out.disconnect();st.host.disconnect(turn,4)}catch(e){}},220)}; // let the last echoes land
    return n}
  /* the late part of a room, one ConvolverNode for everything: bass lasts longest, treble goes first, and the two ears agree only in the bass, as in real rooms. The same room always sounds the same */
  function tail(ctx,secs,dark=4000,pre=.02){
    const sr=ctx.sampleRate,n=Math.floor(Math.max(.15,secs)*sr),b=ctx.createBuffer(2,n,sr),L=b.getChannelData(0),R=b.getChannelData(1),w=f=>1-Math.exp(-2*Math.PI*f/sr),k=[w(300),w(1200),w(Math.min(dark,sr*.4))],coh=w(520),lp=[0,0,0,0,0,0],rate=[.85,1,1.5];
    let seed=2166136261;for(const c of [secs,dark,pre].join('|'))seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;const rnd=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1};let q=0;
    for(let i=0;i<n;i++){const t=i/n,on=Math.min(1,Math.max(0,i/sr/pre-.4)),end=Math.min(1,(1-t)*8),e=rate.map(r=>Math.exp(-5.8*t*r));let m=0,s=0;
      for(let c=0;c<2;c++){const x=rnd();let lo=0,y=0;for(let j=0;j<3;j++){const z=lp[c*3+j]+=k[j]*(x-lp[c*3+j]);y+=(z-lo)*e[j];lo=z}if(c)s=y;else m=y}
      q+=coh*(s-q);const d=s-q;L[i]=(m+d)*on*end;R[i]=(m-d)*on*end}
    return b}
  return {use,heads,get first(){return FIRST},head,load,ready,fit,create,room,walls,heading,look,looking,echoes,tail};
})();
globalThis.PB3D=PB3D;
