/* Pitch Black, episode two: sound engine.
   Every sound in the world has a position. Each one goes through an HRTF panner (the
   filter a real head and ears apply), a distance curve, an "is it behind me" filter and
   a shared stereo room. The listener never moves: the world turns around it. */
'use strict';
const PB = {};
{
const AC = window.AudioContext || window.webkitAudioContext;
let ctx, master, world, poi, self, music, worldLP, worldG, musLP, room, roomG, roomIn, ambientRoomIn, ambientRoomLP, ambientRoomGain, ambienceLevel, musicLevel;
const levels = { master: .8, ambience: 1, music: 1, clarity: 0 };
const raw = {}, buf = {}, waits = new Set(), srcs = new Set();
let run = 0;                                   // bumping this cancels every running scene
class Stop extends Error {}
// Gameplay follows an audio clock from which time spent in the menu is
// removed. Web Audio parameter deadlines still use the real device clock.
let lostTime=0,frozen=null,gate,holdSupported=false,mixer,roomSpec;
const now=()=>frozen?.time??(ctx.currentTime-lostTime);
const isFrozen=()=>frozen!==null;

// Some engines ignore a playback rate of zero. Test a tiny ramp offline,
// with no connection to the speakers. In those engines use suspend/resume.
async function supportsHold(){
  try{
    const ac=new OfflineAudioContext(1,4096,44100),source=ac.createBufferSource();
    const b=ac.createBuffer(1,4096,44100),p=b.getChannelData(0);
    for(let i=0;i<p.length;i++)p[i]=i/p.length;
    source.buffer=b;source.connect(ac.destination);
    source.playbackRate.setValueAtTime(0,1024/44100);
    source.playbackRate.setValueAtTime(1,3072/44100);source.start();
    const out=(await ac.startRendering()).getChannelData(0);
    holdSupported=Math.abs(out[3584]-.375)<.02;
  }catch{}
}
supportsHold();

function rampGate(value){
  const g=gate.gain,t=ctx.currentTime,at=g.value;
  g.cancelScheduledValues(t);g.setValueAtTime(at,t);g.linearRampToValueAtTime(value,t+.006);
}
function freezeGame(){
  if(!ctx||frozen)return;
  const at=ctx.currentTime;
  frozen={time:at-lostTime,hold:holdSupported};
  rampGate(0);
  if(frozen.hold){
    for(const s of srcs)s.hold(at);
  }else ctx.suspend().catch(()=>{});
}
function thawGame(){
  if(!ctx||!frozen)return;
  const at=ctx.currentTime;
  lostTime=at-frozen.time;
  for(const s of srcs){
    if(s.pendingStart)s.startRestored(at);
    else if(frozen.hold)s.release(at);
  }
  frozen=null;
  rampGate(1);
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

// ---- the player's body
const me = { x: 0, z: 0, h: 0 };
let musicSpeech, retiringRoom=null;
PB.focus = 0; PB.focusEnd = 0;
// How far everything else gives way while somebody speaks. In a real room nothing does, so it is 0: what has to be heard is
// near enough, or speaks when it can be. The player's own Voice clarity setting still brings it back, as far as they turn it up.
PB.DUCK = 0; PB.give = 0; const giving=()=>Math.max(PB.DUCK,levels.clarity);
PB.zoom = 0;                                   // 0 open ears, 1 auditory zoom
function rel(x, z) {                           // world position to head position
  const dx = x - me.x, dz = z - me.z, c = Math.cos(me.h), s = Math.sin(me.h);
  const r = dx * c + dz * s, f = dx * s - dz * c;
  return { r, f, d: Math.hypot(dx, dz), a: Math.atan2(r, f) };
}

// During a route change a browser may report 'running' before any samples
// move, or restart a clock without settling the old resume promise. Check
// the clock itself. Only ask the OS for an audio route when it is stalled.
function resumeAudio(ms=4000) { return wakeClock(ctx,ms); }
function wakeClock(ctx,ms) {
  const at=ctx.currentTime,started=performance.now();
  let asked=false,reason=null;
  const wake=()=>{
    if(asked)return;
    asked=true;
    window.webkit?.messageHandlers?.playing?.postMessage(1);
    if(ctx.state!=='closed'){
      try{ctx.resume().catch(e=>{reason=e;});}catch(e){reason=e;}
    }
  };
  if(ctx.state!=='running')wake(); // keep the original user activation
  return new Promise((resolve,reject)=>{
    const check=()=>{
      if(ctx.state==='running'&&ctx.currentTime>at){resolve();return;}
      const elapsed=performance.now()-started;
      if(elapsed>=ms||ctx.state==='closed'){
        reject(reason||new Error('Audio clock did not restart'));return;
      }
      if(elapsed>=120||ctx.state!=='running')wake();
      setTimeout(check,elapsed<125?13:55);
    };
    check();
  });
}
/* The whole game runs on the audio clock, so a clock that stops without a pause is a frozen game.
   Counts only time the page is really drawing, then tells the game, which shows its pause menu. */
let clockSeen = -1, clockStill = 0, clockWall = 0;
function watchClock() {
  const w = performance.now(), step = Math.min(100, w - clockWall); clockWall = w;
  if (!ctx||isFrozen()) {clockStill=0;return;}
  if (ctx.currentTime !== clockSeen) { clockSeen = ctx.currentTime; clockStill = 0; return; }
  if ((clockStill += step) < 1500) return;
  clockStill = 0; PB.onStall?.();
}
// Some browsers build their native HRTF tables on first use. Until then
// the panner can return silence or a centred dry signal. Exercise a real panner
// while loading the first clips. The probe ends at a zero-gain sink,
// bypasses the game mix, and never uses the microphone.
let spatialReady;
async function prepareNative(ctx){
  let tone,pan,split,left,right,sink;
  try{
    tone=ctx.createOscillator();tone.frequency.value=3203;
    pan=ctx.createPanner();pan.panningModel='HRTF';
    if(pan.positionZ){pan.positionX.value=-1;pan.positionZ.value=-.2;}
    else pan.setPosition(-1,0,-.2);
    split=ctx.createChannelSplitter(2);
    left=ctx.createAnalyser();left.fftSize=512;
    right=ctx.createAnalyser();right.fftSize=512;
    sink=ctx.createGain();sink.gain.value=0;
    tone.connect(pan);pan.connect(split);split.connect(left,0);split.connect(right,1);
    left.connect(sink);right.connect(sink);sink.connect(ctx.destination);
    const signal=new Float32Array(512);
    const power=meter=>{
      meter.getFloatTimeDomainData(signal);
      let sum=0;
      for(const amplitude of signal)sum+=amplitude*amplitude;
      return sum;
    };
    let consecutive=0;
    const started=performance.now();
    tone.start();tone.stop(ctx.currentTime+2.3);
    while(performance.now()-started<2200&&ctx.state!=='closed'){
      await new Promise(ok=>setTimeout(ok,17));
      const l=power(left),r=power(right);
      // A working head shadow puts more energy on the left. Require a
      // live far ear too, so a single-channel fallback cannot pass.
      consecutive=l>.04&&r>.0001&&l>r*1.7?consecutive+1:0;
      if(consecutive>=3)return;
    }
  }catch{
    // Older browsers may not implement an analyser. Continue loading.
  }finally{
    try{tone?.stop();}catch{}
    for(const node of [tone,pan,split,left,right,sink])node?.disconnect();
  }
}

// A replacement graph stays silent and private until it has a running
// clock and all of the current sources can be attached to it.
function makeMixer(ctx,muted){
  let master,world,poi,self,music,worldLP,worldG,musLP,roomIn,ambientRoomIn,
    ambientRoomLP,ambientRoomGain,ambienceLevel,musicLevel,musicSpeech,gate;
  master = ctx.createDynamicsCompressor();
  master.threshold.value = -14; master.ratio.value = 5; master.attack.value = .004; master.release.value = .18;
  const out = ctx.createGain(); out.gain.value = levels.master; master.connect(out);
  const lim = ctx.createWaveShaper(), cv = new Float32Array(2049);   // rounds off peaks so nothing can clip
  for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); cv[i] = Math.pow(10,-2.5/20) * Math.sign(x) * (a < .6 ? a : .6 + .36 * Math.tanh((a - .6) / .36)); }
  lim.curve = cv; gate=ctx.createGain();out.connect(gate);gate.connect(lim); gate.gain.value=muted?0:1;lim.connect(ctx.destination);
  const bus = to => { const g = ctx.createGain(); g.connect(to); return g; };
  ambienceLevel = bus(master); ambienceLevel.gain.value = levels.ambience; worldG = bus(ambienceLevel); worldLP = ctx.createBiquadFilter(); worldLP.frequency.value = 20000; worldLP.connect(worldG);
  world = bus(worldLP); poi = bus(master); self = bus(master); musLP = ctx.createBiquadFilter(); musLP.frequency.value = 20000; musicLevel = bus(master); musicLevel.gain.value = levels.music; musLP.connect(musicLevel); musicSpeech=bus(musLP); musicSpeech.gain.value=1; music = bus(musicSpeech); music.gain.value = .5;
  roomIn = ctx.createGain();
  ambientRoomIn=ctx.createGain();ambientRoomLP=ctx.createBiquadFilter();ambientRoomLP.frequency.value=20000;
  ambientRoomGain=ctx.createGain();ambientRoomGain.gain.value=levels.ambience;
  ambientRoomIn.connect(ambientRoomLP);ambientRoomLP.connect(ambientRoomGain);ambientRoomGain.connect(roomIn);
  return {ctx,master,world,poi,self,music,worldLP,worldG,musLP,roomIn,
    ambientRoomIn,ambientRoomLP,ambientRoomGain,ambienceLevel,musicLevel,
    musicSpeech,gate,out,end:lim};
}
function useMixer(graph){
  mixer=graph;
  ({ctx,master,world,poi,self,music,worldLP,worldG,musLP,roomIn,ambientRoomIn,
    ambientRoomLP,ambientRoomGain,ambienceLevel,musicLevel,musicSpeech,gate}=graph);
  PB.ctx=ctx;PB.out=graph.out;PB.end=graph.end;
}

function start() {
  // Play, title media and Restart begin a new scene. A closed device can
  // never be resumed. In-scene Resume uses reconnectAudio to keep the take.
  if(ctx?.state==='closed'){
    for(const s of [...srcs])s.dispose();
    ctx=null;room=roomG=roomSpec=retiringRoom=frozen=null;
    lostTime=last=clockStill=0;clockSeen=lastSpatial=-1;
  }
  if (ctx) return resumeAudio().then(()=>{if(PB.state?.scene<0)thawGame();});
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  ctx = PB.ctx = new AC({ latencyHint: 'interactive' });
  useMixer(makeMixer(ctx,false));
  const live=resumeAudio();
  const device=ctx;
  spatialReady=live.then(()=>prepareNative(device),()=>{});
  return live;
}

/* A room is an impulse response: a few early echoes, each reaching one ear before the
   other, then a tail that is different in each ear. */
function setLevels(values) {
  for (const k of Object.keys(levels)) if (Number.isFinite(values[k])) levels[k] = clamp(values[k], 0, 1);
  if (ctx) for (const [node, k] of [[PB.out, "master"], [ambienceLevel, "ambience"], [musicLevel, "music"]]) node.gain.setTargetAtTime(levels[k], ctx.currentTime, .025);
}
/* What a room is made of and how it is shaped, laid over its tail.
   Tight and bright: metal, which rings at a pitch. Small: walls that answer at once. Large: walls that answer late.
   Never at an even beat. Two bare walls do that, and behind footsteps and taps it is a flutter
   (soundcheck/flutter.cjs measures it for every room). */
function character(b,secs,dark,size){
  const sr=b.sampleRate,L=b.getChannelData(0),R=b.getChannelData(1),n=L.length;
  let peak=0;for(let i=0;i<n;i+=3)peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));
  if(!peak||secs<.12)return b;
  const w=blunt(sr,dark);
  let seed=Math.round(secs*7919+dark*31+size*1e6)>>>0;const any=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  // `count` echoes between two times, closing up as they go, together as strong as one of `g`
  const cluster=(from,to,count,g,fall)=>{const v=[];let sum=0;for(let k=0;k<count;k++){const u=(k+any()*.9)/count,a=Math.exp(-fall*u);v.push([from+(to-from)*Math.pow(u,.72),a,(any()<.5?-1:1)*(.25+.5*any())]);sum+=a*a;}for(const [t,a,side] of v)hit(t,g*a/Math.sqrt(sum),side);};
  const hit=(t,g,balance)=>{const i=Math.floor(t*sr);for(let k=0;k<w&&i+k<n;k++){const v=peak*g*Math.sqrt(9/w)*Math.sin(Math.PI*(k+1)/(w+1));L[i+k]+=v*(1-balance);R[i+k]+=v*(1+balance);}};
  // A small room has no tail to hear, so its walls have to do the work: a few hard early echoes at its own
  // spacing, and the boxy hum of its own size, an octave or more apart between a cupboard and a workshop.
  if(secs<1.25&&size<=.05){
    const lead=clamp(size,.004,.05),hum=clamp(1.25/lead,62,265),live=clamp(dark/5200,.25,1);
    cluster(lead*.8,lead*3.4,18,2.1,1.9);
    for(const [m,g,q] of [[1,.62,1],[1.47,.46,.8],[2.09,.34,.62],[3.3,.2*live,.45]]){const w=2*Math.PI*hum*m/sr,life=sr*Math.max(.05,secs*.34*q);
      for(let i=0,e=Math.min(n,Math.floor(life*5));i<e;i++){const v=peak*g*Math.sin(w*i)*Math.exp(-i/life);L[i]+=v;R[i]+=v*(1-.12*m%1);}}
  }
  if(size>.05){
    const gap=.085+size*1.15;
    [1,1.71,2.29,3.37].forEach((k,i)=>cluster(gap*k,gap*k+.016+.012*i,5+3*i,.95*Math.pow(.6,i),1.2));
  }else if(size<=.016&&secs>.5&&dark>4200){
    for(const [hz,g] of [[311,.34],[487,.26],[823,.17]])for(let i=0;i<Math.min(n,sr*secs*.8);i++){const v=peak*g*Math.sin(2*Math.PI*hz*i/sr)*Math.exp(-4.2*i/(sr*secs));L[i]+=v;R[i]+=v*.96;}
  }else if(secs>.3&&dark<3000&&size<.03){
    cluster(.012+size*.5,Math.min(secs*.6,.012+size*4),26,.75,2.6);
  }
  return b;
}
/* An iron cistern: the low end hangs for half a minute, the top for a few seconds.
   Cut at twelve seconds with a fade, which is where a phone still copes and an ear has given up. */
function endless(ctx){
  const sr=ctx.sampleRate,n=Math.floor(12*sr),b=ctx.createBuffer(2,n,sr);
  for(let c=0;c<2;c++){
    const d=b.getChannelData(c);let rs=(c?77:31)>>>0,a=0,m=0,u=0;
    const ka=1-Math.exp(-2*Math.PI*230/sr),km=1-Math.exp(-2*Math.PI*1500/sr),ku=1-Math.exp(-2*Math.PI*5000/sr);
    for(let i=0;i<n;i++){
      rs=(Math.imul(1664525,rs)+1013904223)>>>0;const x=rs/2147483648-1,t=i/sr;
      a+=(x-a)*ka;m+=(x-m)*km;u+=(x-u)*ku;
      d[i]=(a*2.6*Math.exp(-6.9*t/24)+(m-a)*.62*Math.exp(-6.9*t/9)+(u-m)*.14*Math.exp(-6.9*t/3.2)+(x-u)*.09*Math.exp(-6.9*t/1.1))*Math.min(1,t/.07)*Math.min(1,(12-t)/3);
    }
  }
  return b;
}
/* How long a room holds each pitch, from how long it holds 1 kHz. The fits are to 37 measured rooms (realism/measured.json):
   treble goes sooner the longer the room rings, because the air takes it. `dark` then says how soft the walls are. */
const HELD=[[63,.88,.02,1.3],[250,.84,.03,1.3],[500,.92,.02,1.1],[1000,1,0,1],[2000,.765,.203,1],[4000,.654,.437,.88],[8000,.733,.964,.75],[16000,.925,2.294,.6]];   // the last number: never longer than this share of 1 kHz
function holds(mid,dark){
  const soft=clamp(3300/dark,.8,2.2),rate=HELD.map(([f,k,c,most])=>[Math.log(f),Math.log(Math.max(k/mid+c,1/(mid*most))*(f>1000?1+(soft-1)*Math.min(1,Math.log2(f/1000)/2):1))]);
  return f=>{const x=Math.log(Math.max(63,f));let i=1;while(i<rate.length-1&&x>rate[i][0])i++;const [p,u]=rate[i-1],[q,v]=rate[i];return Math.exp(-(u+(v-u)*clamp((x-p)/(q-p),0,1)));};
}
/* The late sound: noise made a fortieth of a second at a time, each pitch fading at its own rate. The ears agree in the bass and not above it. */
const WN=1024,WC=Array.from({length:WN/2},(_,i)=>Math.cos(2*Math.PI*i/WN)),WS=Array.from({length:WN/2},(_,i)=>Math.sin(2*Math.PI*i/WN)),WW=Array.from({length:WN},(_,i)=>Math.sin(Math.PI*(i+.5)/WN));
function toWave(re,im){
  for(let i=1,j=0;i<WN;i++){let b=WN>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}
  for(let m=2;m<=WN;m<<=1){const h=m>>1,q=WN/m;for(let i=0;i<WN;i+=m)for(let j=0;j<h;j++){const c=WC[j*q],s=WS[j*q],a=i+j,b=a+h,x=re[b]*c-im[b]*s,y=re[b]*s+im[b]*c;re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y;}}
}
function late(L,R,sr,mid,dark,loud,random){
  const n=L.length,half=WN/2,last=holds(mid,dark),g=new Float64Array(half),keep=new Float64Array(half),same=new Float64Array(half),re=new Float64Array(WN),im=new Float64Array(WN);let all=0;
  for(let k=1;k<half;k++){const f=k*sr/WN;
    // a one-pole wall, and a mouth or a boot sends its treble forwards, so less of it reaches the room
    g[k]=f<30?0:1/Math.sqrt(1+(f/dark)**2)/Math.sqrt(1+(f/7000)**2);all+=g[k]*g[k];
    keep[k]=Math.exp(-6.91*half/sr/last(f));same[k]=clamp(1.15-f/550,0,.95);}
  const scale=loud/Math.sqrt(all*2),bell=()=>(random()+random()+random()+random()-2)*1.732;
  for(let at=-half;at<n;at+=half){
    re.fill(0);im.fill(0);
    for(let k=1;k<half;k++){const a=g[k]*scale;g[k]*=keep[k];if(a<1e-8)continue;
      const p=bell()*a,q=bell()*a,s=same[k],d=Math.sqrt(1-s*s),u=s*p+d*bell()*a,v=s*q+d*bell()*a;re[k]=p-v;im[k]=q+u;re[WN-k]=p+v;im[WN-k]=u-q;}
    toWave(re,im);for(let i=Math.max(0,-at);i<WN&&at+i<n;i++){L[at+i]+=re[i]*WW[i];R[at+i]+=im[i]*WW[i];}
  }
}
const blunt=(sr,dark)=>Math.round(clamp(sr/Math.min(dark,5000)*.9,9,46));
function impulse(ctx,secs,wet,dark,size,kind){
  if(kind==='endless')return endless(ctx);
  const custom=PBHRTF.room?.(ctx,secs,wet,dark,size);
  if(custom)return character(custom,secs,dark,size);
  const sr = ctx.sampleRate, n = Math.floor(Math.max(.15, secs) * sr), b = ctx.createBuffer(2, n, sr);
  const L = b.getChannelData(0), R = b.getChannelData(1), a = Math.exp(-2 * Math.PI * dark / sr);
  // Consistent architectural signature on returning to exactly the same
  // acoustic space. Deterministic IR, not random reverb every doorway visit.
  // No extra retained impulse buffers on the phone.
  let rs=2166136261;for(const c of [sr,secs,dark,size].join('|'))rs=Math.imul(rs^c.charCodeAt(0),16777619)>>>0;
  const roomRandom=()=>{rs=(Math.imul(1664525,rs)+1013904223)>>>0;return rs/4294967296};
  // Walls and air take the treble first, so each pitch dies at its own rate. A single rate for all of them is heard as hiss.
  late(L,R,sr,Math.max(.13,secs*.9),dark,.577*Math.sqrt((1-a)/(1+a)),roomRandom);
  for(let i=0;i<n;i++){const e=Math.min(1,i/(size*sr*2))*Math.min(1,(n-i)/(.25*n));L[i]*=e;R[i]*=e;}
  for (let k = 0; k < 7; k++) {
    const t = size * (1 + Math.pow(k, .8) * .8 + roomRandom() * .9), side = k % 2 ? 1 : -1, itd = .0005 * side, g = .5 * Math.pow(.72, k);
    const i = Math.floor(t * sr), j = Math.floor((t + itd) * sr), w = blunt(sr, dark), one = g * 1.4 / Math.sqrt(w);
    // a wall blurs what it sends back; a single sample would be a click with every pitch in it
    for (let m = 0; m < w; m++) { const v = one * Math.sin(Math.PI * (m + 1) / (w + 1)); if (i + m < n) L[i + m] += v * (side < 0 ? 1 : .6); if (j + m < n && j > 0) R[j + m] += v * (side > 0 ? 1 : .6); }
  }
  return character(b,secs,dark,size);
}
/* Rooms are pushed further apart than life. Each value moves away from an ordinary
   room, so small places turn dry and close, and halls turn vast. */
const apart=(v,middle,power)=>middle*Math.pow(v/middle,power);
const exaggerate=(secs,wet,dark,size)=>[
  clamp(apart(secs,.95,1.42),.10,6.2),
  wet?clamp(apart(wet,.33,1.4),.012,.98):0,
  clamp(apart(dark,3300,1.45),900,13000),
  clamp(apart(size,.026,1.3),.004,.13)];
function setRoom(secs, wet, dark = 4000, size = .02, kind) {
  PB.hangs=secs;                                     // how long this place holds a sound, for Streamer mode
  roomSpec=exaggerate(secs,wet,dark,size);if(kind)roomSpec.push(kind);PB.roomNow=roomSpec;
  // Inside the acoustic world the rooms themselves reverberate.
  if(!PB.acoustics?.active)buildRoom();
}
function buildRoom(){
  const wet=roomSpec[1];
  const b=impulse(ctx,...roomSpec);
  // Crossfade between spaces to preserve the preceding tail through an archway.
  const old=room, oldG=roomG, t=ctx.currentTime;
  // A fast turn across zone boundaries cannot accumulate many long IRs.
  // Retain one previous tail, retire any older crossfade immediately.
  if(retiringRoom){const [n,g]=retiringRoom;try{roomIn.disconnect(n);n.disconnect();g.disconnect();}catch(e){}retiringRoom=null;}
  room=ctx.createConvolver();room.buffer=b;roomG=ctx.createGain();roomG.connect(master);roomG.gain.value=old?0:wet;roomIn.connect(room);room.connect(roomG);
  if(old){
    roomG.gain.setTargetAtTime(wet,t,.12);oldG.gain.setTargetAtTime(0,t,.18);
    const retiring=[old,oldG],inlet=roomIn;retiringRoom=retiring;
    setTimeout(()=>{try{inlet.disconnect(old);old.disconnect();oldG.disconnect();}catch(e){}if(retiringRoom===retiring)retiringRoom=null;},1100);
  }

}

// Hand the shared reverb over to the acoustic world, or take it back.
PB.classicRoom=on=>{
  if(on){if(!room&&roomSpec&&ctx&&ctx.state!=='closed')buildRoom();return;}
  if(!room)return;
  const old=room,oldG=roomG,inlet=roomIn;room=roomG=null;
  oldG.gain.setTargetAtTime(0,ctx.currentTime,.18);
  setTimeout(()=>{try{inlet.disconnect(old);old.disconnect();oldG.disconnect();}catch(e){}},1100);
};

// ---- loading: everything downloads once, and is decoded only while a scene needs it
// Keep a bounded compressed cache. The offline app reads whole FLAC packs,
 // then copies encoded slices; retaining both indefinitely doubled storage in
 // WebKit's audio process. Resolved-only LRU eviction cannot cancel in-flight fetches.
const packs = new Map(), rawTouch = new Map();
let rawBytes=0,packBytes=0,cacheSerial=0,peakRawBytes=0,peakPackBytes=0,peakDecodedBytes=0,decodedTotal=0,peakSources=0;
let pinned=new Set();
const PACK_LIMIT=32*1024*1024, RAW_LIMIT=24*1024*1024;
function prunePacks(){
  const done=[...packs.entries()].filter(([,v])=>v.bytes>0).sort((a,b)=>a[1].last-b[1].last);
  while((packBytes>PACK_LIMIT||done.length>5)&&done.length>1){const [i,v]=done.shift();if(packs.get(i)===v){packs.delete(i);packBytes-=v.bytes;}}
}
function pruneRaw(){
  if(rawBytes<=RAW_LIMIT)return;
  const keys=[...rawTouch.entries()].filter(([n])=>!pinned.has(n)).sort((a,b)=>a[1]-b[1]);
  for(const [n] of keys){if(rawBytes<=RAW_LIMIT)break;if(raw[n]){rawBytes-=raw[n].byteLength;delete raw[n];}rawTouch.delete(n);}
}
// A real iOS memory warning may arrive while a scene is decoding. Keep
// every pinned slice and pending request; drop only recoverable caches.
// No live AudioBuffer, panner, filter or running sound is touched.
function trimIdleCompressed(){
  let released=0;
  for(const [i,v] of packs){if(!v.bytes)continue;packs.delete(i);packBytes-=v.bytes;released+=v.bytes;}
  for(const [n] of rawTouch){if(pinned.has(n))continue;const b=raw[n];if(b){rawBytes-=b.byteLength;released+=b.byteLength;delete raw[n];}rawTouch.delete(n);}
  return released;
}
PB.trimIdleCompressed=trimIdleCompressed;
async function getPack(i) {
  for (let t = 0; ; t++) {
    // A stalled mobile connection must not leave Play suspended forever.
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),30000);
    try {
      // The first request can use the immutable pack cache. A retry
      // must be able to replace an incomplete cached download.
      const r=await fetch('audio/scene'+(i+1)+'.flac',{signal:controller.signal,cache:t?'reload':'default'});
      if(!r.ok) throw new Error('Sound pack '+(i+1)+' returned '+r.status);
      const b=await r.arrayBuffer();
      if(PB.packSizes && b.byteLength!==PB.packSizes[i])throw new Error('Incomplete sound pack '+(i+1));
      return b;
    }
    catch (e) { if (t >= 2) throw e; await new Promise(r => setTimeout(r, 500 * (t + 1))); }
    finally { clearTimeout(timeout); }
  }
}
function pack(i){
  let entry=packs.get(i);if(entry){entry.last=++cacheSerial;return entry.promise;}
  entry={last:++cacheSerial,bytes:0,promise:null};packs.set(i,entry);
  entry.promise=getPack(i).then(b=>{entry.bytes=b.byteLength;packBytes+=entry.bytes;peakPackBytes=Math.max(peakPackBytes,packBytes);prunePacks();return b;},e=>{if(packs.get(i)===entry)packs.delete(i);throw e;});
  return entry.promise;
}
async function fetchOne(n) {
  if(buf[n])return;
  if(raw[n]){rawTouch.set(n,++cacheSerial);return;}
  const at = PB.index[n]; if (!at) throw new Error('No such sound '+n);
  const p = await pack(at[0]);
  if(!raw[n]){raw[n]=p.slice(at[1],at[1]+at[2]);rawBytes+=raw[n].byteLength;peakRawBytes=Math.max(peakRawBytes,rawBytes);}
  rawTouch.set(n,++cacheSerial);pruneRaw();
}
// Variations keep the public/logical cue ID stable. A shared shuffled family
// (e.g. boots 0–4) includes every real take, and never repeats the exact
// waveform immediately. Unmapped timing/pitch cues and music play unchanged.
const variationState=new Map(), variationGroups=new Map();
let variantManifest=null;
function groups(){
  const current=PB.variations||{};
  if(current===variantManifest)return variationGroups;
  variantManifest=current;variationGroups.clear();variationState.clear();
  const family=new Map();
  for(const [base,alt] of Object.entries(current)){
    if(!PB.index[base]||!Array.isArray(alt)||!alt.length)continue;
    const valid=alt.filter(n=>PB.index[n]&&n!==base);if(!valid.length)continue;
    const key=valid.slice().sort().join('|');let g=family.get(key);
    if(!g){g={key,bases:[],alternatives:valid};family.set(key,g);}
    g.bases.push(base);variationGroups.set(base,g);
  }
  for(const g of family.values())g.pool=[...new Set([...g.bases,...g.alternatives])];
  return variationGroups;
}
// A story beat has a stable ID across campaigns. Resolve the performance
// at preload and playback, while old notes still address the original clip.
PB.lineTake=id=>id&&Object.hasOwn(PB.retakes||{},id)?PB.retakes[id]:id;
const takeFor=n=>n.startsWith('v_')?'v_'+PB.lineTake(n.slice(2)):n;
function expandVariants(names){
  const g=groups(), q=new Set([...names].map(takeFor));
  // An edited line can replace a family of stock barks. Do not preload
  // the old words or their alternates when the chapter uses its new take.
  for(const n of names)for(const a of (g.get(takeFor(n))?.pool||[]))q.add(a);
  return [...q];
}
function selectTake(n,o={}){
  n=takeFor(n);
  if(o.invariant)return n;
  const g=groups().get(n);if(!g)return n;
  const pool=g.pool.filter(a=>buf[a]);if(pool.length<2)return n;
  let state=variationState.get(g.key);
  if(!state){const bag=pool.filter(a=>a!==n);for(let j=bag.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[bag[j],bag[k]]=[bag[k],bag[j]];}state={last:n,bag};variationState.set(g.key,state);return n;}
  state.bag=state.bag.filter(a=>pool.includes(a));
  if(!state.bag.length){state.bag=[...pool];for(let j=state.bag.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[state.bag[j],state.bag[k]]=[state.bag[k],state.bag[j]];}}
  if(state.bag[0]===state.last){const j=state.bag.findIndex(a=>a!==state.last);if(j<0){state.bag=[...pool.filter(a=>a!==state.last)];}else [state.bag[0],state.bag[j]]=[state.bag[j],state.bag[0]];}
  const a=state.bag.shift()||n;state.last=a;return a;
}
PB.expandVariants=expandVariants;
async function fetchAll(names, prog) {
  // Schedule packs together. Several adjacent dialogue clips often share a
  // pack and previously occupied every worker waiting on the same request.
  const batches=new Map();
  let total=0,done=0;
  for(const name of expandVariants(names)){
    const entry=PB.index[name];
    if(!entry)throw Error('No such sound '+name);
    const [i,,size]=entry;
    if(!batches.has(i))batches.set(i,[]);
    batches.get(i).push(name);total+=size;
  }
  const queue=[...batches.values()];
  await Promise.all(Array.from({length:Math.min(6,queue.length)},async()=>{
    while(queue.length){
      const names=queue.shift();
      await Promise.all(names.map(fetchOne));
      if(prog){for(const name of names)done+=PB.index[name][2];prog(done/total);}
    }
  }));
}
// Native lossless FLAC slices; optional permissively licensed libFLAC fallback for browsers with unavailable decoding.
function bounded(p,ms,label){let timer;return Promise.race([p,new Promise((_,no)=>timer=setTimeout(()=>no(new Error(label+' timed out')),ms))]).finally(()=>clearTimeout(timer));}
let useFallback=/Firefox\//.test(navigator.userAgent);
async function decode(n){if(!useFallback){try{return await bounded(new Promise((ok,no)=>ctx.decodeAudioData(raw[n].slice(0),ok,no)),3500,'Native FLAC decode '+n)}catch(e){useFallback=true}}
  try{return await PBFLAC.decode(ctx,raw[n]);}catch(e){   // a busy phone can be too slow for the first try: the browser's own decoder gets as long as it needs
    console.warn('Second decoder failed on '+n);return await bounded(new Promise((ok,no)=>ctx.decodeAudioData(raw[n].slice(0),ok,no)),20000,'Native FLAC decode '+n);}}
// A few older recordings were cut in the middle of a wave where they repeat. The last moments are faded into
// the first, and the loop starts again just after them.
function mend(n,b){
  // One loud drop in a loop of rain gives away how long it is. [from, to, how much of it is left] in seconds. More than 1 is louder.
  for(const [t,u,g] of PB.soften?.[n]||[])for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c),i=Math.round(t*b.sampleRate),j=Math.min(d.length,Math.round(u*b.sampleRate)),e=.008*b.sampleRate;for(let k=i;k<j;k++)d[k]*=1-(1-g)*Math.min(1,(k-i)/e,(j-k)/e);}
  const w=PB.seams?.[n],P=PB.loops[n];if(!w||!P)return b;
  const r=b.sampleRate,W=Math.round(w*r),from=Math.round(.12*r),end=Math.min(b.length,Math.round((.12+P)*r));
  for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let k=0;k<W;k++){const u=(k+1)/(W+1)*Math.PI/2;d[end-W+k]=d[end-W+k]*Math.cos(u)+d[from+k]*Math.sin(u);}}
  return b;
}
async function need(names) {
  names=expandVariants(names); const keep=new Set(names),r=run; pinned=keep;
  // Previous scene has stopped its sources; old nodes retain any buffers still
  // fading, but the main cache need not hold them through the next decode.
  for(const k in buf)if(!keep.has(k)){decodedTotal-=buf[k].length*buf[k].numberOfChannels*4;delete buf[k];}
  await fetchAll(names);if(r!==run)throw new Stop();
  const q=names.filter(n=>!buf[n]);let cursor=0;
  await Promise.all(Array.from({length:Math.min(4,q.length)},async()=>{
    while(cursor<q.length){const n=q[cursor++];const b=mend(n,await decode(n));if(r!==run)throw new Stop();if(!buf[n]){buf[n]=b;decodedTotal+=b.length*b.numberOfChannels*4;peakDecodedBytes=Math.max(peakDecodedBytes,decodedTotal);}}
  }));
  if(r!==run)throw new Stop();
  if(PBHRTF.selected==='native'&&spatialReady){
    await spatialReady;
    if(r!==run)throw new Stop();
    spatialReady=null;
  }
  // Only undecoded future-prefetch slices benefit from the compressed copy;
  // currently decoded clips are already playable, so discard their duplicates.
  for(const n of keep){if(raw[n]){rawBytes-=raw[n].byteLength;delete raw[n];rawTouch.delete(n);}}
  pinned=new Set();pruneRaw();prunePacks();
}
function decodedBytes(){return decodedTotal;}
PB.memorySnapshot=()=>({rawBytes,packBytes,decodedBytes:decodedBytes(),peakRawBytes,peakPackBytes,peakDecodedBytes,packCount:packs.size,decodedClips:Object.keys(buf).length,activeSources:srcs.size,peakSources,hrtf:PBHRTF.deviceFailed?.(ctx)?'native':PBHRTF.selected});

/* A sound with a place in the world. mode: 'world' (muffled by the zoom), 'poi' (what the
   zoom is for), 'self' (in the player's own head, no panning), 'head' (fixed to the head). */
const CRITICAL=new Set(['mega','ball','ping','ep_train_pass','ns4_train_roll','ns4_pressure_high','ns4_chain_tension','ns5_water_steady','ns6_radio_carrier','ep_cross_signal','ep_water_rise','draft','husk','dial','ep_waterpump','captain_whistle','ep_rope','swoop','charge','grab','rattle','bell0','bell1','bell2']);
function standardPanner(device){
  const pan=device.createPanner();
  pan.panningModel='HRTF';pan.distanceModel='linear';pan.rolloffFactor=0;
  return pan;
}
PB.standardPanner=standardPanner;
Object.defineProperty(PB,'mixer',{get:()=>mixer});
PB.replaceFailedPanners=device=>{
  if(device!==ctx||device.state==='closed')return;
  // Preserve each playing or held buffer and its filter. Replace just the
  // broken stage, including its feed to the current room and dry bus.
  for(const s of srcs){
    if(!s.pan?.pb3d||s.stopping||s.dead)continue;
    const old=s.pan;
    s.pan=standardPanner(device);
    delete s.lastPos;delete s.params;
    s.place(true,device);
    s.vol.disconnect();s.vol.connect(s.pan);
    s.pan.connect(s.mode==='poi'?poi:world);s.pan.connect(s.send);
    old.disconnect();
  }
};
// Someone listening for you is never turned down.
const S_quiet=()=>!!PB.state?.world?.quiet;
class Src {
  constructor(n, o = {}) {
    Object.assign(this, { n, x: 0, z: 0, y: 0, g: 1, ref: 2.5, mode: 'world', wet: .25, rate: 1, loop: false, fix: false }, o);
    // A doorway tap receives the *same running signal* as its obscured
    // source, not another randomly selected/restarted buffer. Each path
    // keeps its own position, low-pass, gain and room send.
    const origin=this.routeFrom;
    if(origin&&(!origin.input||origin.dead||origin.stopping)){this.dur=0;this.dead=true;return;}
    const chosen=this.asset=origin?origin.asset:selectTake(n,o);const speaker=chosen.startsWith('v_')?PB.lines?.[chosen.slice(2)]?.[0]:null;
    const role=o.inPerson&&speaker==='ear'?'finn':speaker;
    this.trim=chosen.startsWith('v_')?PB.voiceTrim?.[chosen.slice(2)]??PB.voiceTrim?.[chosen.slice(2).replace(/^av_(.+)_\d+$/,'$1')]??1:1;this.voiceRole=role;if(role&&!this.voiceLane)this.voiceLane=this.mode==='poi'?'direct':this.mode==='world'?'ambient':null;if(role)this.trim*=PB.raised?.(this)??1;const b=origin?origin.s.buffer:buf[chosen]||buf[n]; if (!b) { console.warn('missing sound', n); this.dur = 0; return; }
    const sampleOffset=!this.loop&&Number.isFinite(o.offset)?clamp(o.offset,0,Math.max(0,b.duration-.02)):0;
    this.dur = (b.duration-sampleOffset) / this.rate;this.startedAt=now();this.deviceStart=ctx.currentTime;
    const P=PB.loops[chosen]||PB.loops[n];
    const off = o.loop && P && !o.sync ? Math.random() * P : sampleOffset;
    this.position=off;
    this.positionAt=Math.max(this.startedAt,o.at||0);
    this.connectAudio(mixer,b,origin);
    if(origin){(origin.routeTaps ||= new Set()).add(this);}
    else {
      // A scene may finish decoding while the menu is open. Defer this
      // start entirely, including the case of a running replacement graph.
      if(frozen)this.pendingStart=true;
      else this.s.start(o.at?ctx.currentTime+Math.max(0,o.at-now()):0,off);
    }
    srcs.add(this);peakSources=Math.max(peakSources,srcs.size);
  }
  connectAudio(graph,b,origin){
    const {ctx,self,world,poi,music}=graph,role=this.voiceRole;
    const P=PB.loops[this.asset]||PB.loops[this.n];
    const s = this.s = origin?origin.s:ctx.createBufferSource();
    if(!origin){
      s.buffer=b;s.playbackRate.value=this.rate;
      s.onended=()=>{if(this.s===s)this.dispose();};
    }
    if (this.loop&&!origin) { s.loop = true; if (P) { const whole = b.duration < .12 + P; s.loopStart = whole ? 0 : .12 + (PB.seams?.[this.asset] || 0); s.loopEnd = whole ? b.duration : .12 + P; } }
    this.vol = ctx.createGain();
    // Actor recordings remain clean originals. The acoustic channel carries
    // character: near earpiece, a far wall loudspeaker, or a physical tape.
    // Gentle band shaping is intentionally intelligible, never a telephone
    // effect on required left/right or combat cues.
    let input=origin?origin.input:s;
    if(!origin&&(role==='ear'||role==='tan'||role==='tape'||this.radio)){
      const hp=this.voiceHP=ctx.createBiquadFilter();hp.type='highpass';hp.Q.value=.55;
      hp.frequency.value=this.radio?194:role==='tan'?180:role==='ear'?105:75;s.connect(hp);input=hp;
    }
    // A murmur from right behind you loses the part of speech that carries words.
    // Give back what the back of the head takes.
    else if(!origin&&this.clear){
      const lift=this.voiceHP=ctx.createBiquadFilter();lift.type='highshelf';
      lift.frequency.value=1500;lift.gain.value=this.clear;s.connect(lift);input=lift;
    }
    this.input=input;
    if (this.mode === 'self') { this.vol.gain.value = this.g*this.trim; input.connect(this.vol); this.vol.connect(self); this.tail(.5,graph); }
    else if (this.mode === 'bed') { this.vol.gain.value = this.g; input.connect(this.vol);
      if(this.n?.startsWith('air_')){this.wall=[0,1].map(()=>{const f=ctx.createBiquadFilter();f.type='lowshelf';f.frequency.value=40;f.gain.value=0;return f;});this.vol.connect(this.wall[0]);this.wall[0].connect(this.wall[1]);this.wall[1].connect(world);}
      else this.vol.connect(world);
      this.tail(.5,graph); }
    else if (this.mode === 'music') { this.vol.gain.value = this.g; input.connect(this.vol); this.vol.connect(music); }
    else {
      this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = .3;
      this.pan=PBHRTF.create(ctx,this)||standardPanner(ctx);
      input.connect(this.lp); this.lp.connect(this.vol); this.vol.connect(this.pan.input||this.pan); this.pan.connect(this.mode === 'poi' ? poi : world); this.tail(1,graph);
      this.place(true,ctx);
    }
    PB.acoustics?.join(this,ctx);
  }
  // Integrate changes in engine and creature pitch on the game clock.
  // Constant-rate speech stays sample-aligned, including clips with offsets.
  cursor(t){
    const elapsed=Math.max(0,t-this.positionAt), target=this.targetRate??this.rate;
    const decay=this.rateDecay||.025;
    const start=this.rateFrom??this.rate, k=-Math.expm1(-elapsed/decay);
    let position=this.position+target*elapsed+(start-target)*decay*k;
    if(this.loop){
      const from=this.s.loopStart, end=this.s.loopEnd||this.s.buffer.duration;
      if(position>=end&&end>from)position=from+(position-from)%(end-from);
    }
    return {position,rate:start+(target-start)*k};
  }
  startRestored(t){
    const start=t+Math.max(0,this.positionAt-now());
    const speed=this.s.playbackRate;
    speed.setValueAtTime(this.rateFrom??this.rate,start);
    if(this.targetRate!==undefined)speed.setTargetAtTime(this.targetRate,start,this.rateDecay||.025);
    this.s.start(start,this.position);
    this.deviceStart=start;
    delete this.pendingStart;
  }
  hold(t){
    if(this.routeFrom||this.dead||this.stopping||this.pendingStart||this.heldRate!==undefined)return;
    const r=this.s.playbackRate;
    this.heldRate=r.value||this.targetRate||this.rate;
    if(this.targetRate!==undefined){
      const time=now();
      this.position=this.cursor(time).position;
      this.positionAt=Math.max(time,this.positionAt);
      this.rateFrom=this.heldRate;this.rateDecay=.025;
    }
    r.cancelScheduledValues(t);
    r.setValueAtTime(0,t);
  }
  release(t){
    if(this.routeFrom||this.dead||this.stopping||this.heldRate===undefined)return;
    // A latch or other source scheduled just ahead of the pause must
    // still wait the rest of that interval before becoming audible.
    const start=t+Math.max(0,(this.at||0)-now()),r=this.s.playbackRate;
    r.cancelScheduledValues(t);
    r.setValueAtTime(this.heldRate,start);
    r.setTargetAtTime(this.targetRate??this.rate,start,.025);
    delete this.heldRate;
  }
  dispose(){
    if(this.dead)return;
    PB.acoustics?.end(this);
    this.dead=true;srcs.delete(this);
    if(this.routeFrom){
      this.routeFrom.routeTaps?.delete(this);
      try{this.input.disconnect(this.lp);}catch(e){}
    }else{
      for(const tap of [...(this.routeTaps||[])])tap.dispose();
      for(const n of [this.s,this.voiceHP])try{n?.disconnect();}catch(e){}
    }
    for(const n of [this.lp,this.vol,this.pan,this.send])try{n?.disconnect();}catch(e){}
  }
  tail(k,{ctx,ambientRoomIn,roomIn}) {
    // Nothing in the world is ever quite dry. A dead room is dead because of the
    // room. Only what is outside the world, or in your ear, skips it.
    const role=this.voiceRole;
    if(this.mode==='poi'||this.mode==='world'){if(!this.radio&&!['ear','sys','tape'].includes(role))this.wet=Math.max(this.wet||0,this.priority==='critical'?.10:role?.15:.20);}
    else if(this.mode==='bed')this.wet=Math.max(this.wet||0,.55); this.send = ctx.createGain(); this.send.gain.value = this.wet * k; (this.pan || this.vol).connect(this.send); this.send.connect(this.mode==='world'||this.mode==='bed'?ambientRoomIn:roomIn); }
  // How much of a sound goes into the room. Your own steps are the main thing that tells you where you are,
  // so they always ring the room in full and the room alone decides how loud that is. Everything else rings more the further off it is.
  space(d){
    if(this.ownFoot||this.footResidue){
      const [secs,wet]=PB.roomNow||[1,.3];
      // Small hard rooms answer at once and loudly. Padded rooms and open ground do not answer at all.
      return wet<.055?.5:secs<1.25?.7*clamp(.62/wet,1,3):.7;
    }
    return this.wet*(this.voiceRole?clamp(.5+d/11,.5,2.2):clamp(.8+d/11,.8,2.5));
  }
  place(snap,device=ctx) {
    if(this.disposeAt!==undefined&&now()>=this.disposeAt){this.dispose();return;}
    if (!this.pan || this.dead || this.stopping) return;
    // In the acoustic world a sound arrives round corners and through walls,
    // from where it really seems to come from, instead of straight at you.
    const heard=this.heard=PB.acoustics?.hear(this);   // kept for Streamer mode
    const p = heard || (this.fix ? { r: this.x, f: -this.z, d: Math.hypot(this.x, this.z), a: Math.atan2(this.x, -this.z) } : rel(this.x, this.z));
    const y = heard ? heard.y : this.y, d = Math.hypot(heard ? heard.len : p.d, y); this.d = d; this.a = p.a;
    let far=this.ref / (this.ref + Math.max(0, d - 1));
    // A line meant for the player still sounds far away (dull, with more room), but never drops below hearing.
    if(this.voiceLane==='script')far=Math.max(far,.46);
    // Over still water at night: falls away at half the usual rate, and keeps its edges.
    if(this.far)far=Math.sqrt(far);
    // In the acoustic world a sound has one strength and falls off as in life (pb3d/world-ep2.js)
    const life=!!PB.acoustics?.active;if(life)far=heard?1:PB.acoustics.plainly(this,d);
    let g = this.g * this.trim * (heard ? 1 : this.routeGain??1) * (this.placeGain??1) * far, f = life?20000:20000 / (1 + d * .035), duck = 1;
    if(this.far)f=Math.max(f,9500);
    const back = life?0:clamp((Math.abs(p.a) - 1.5) / 1.4, 0, 1);          // behind you: duller and a touch quieter
    // HRTF already supplies spectral direction information. A moderate
    // redundant rear shade, not a second severe low-pass over the pinna.
    const measured=!!this.pan.profile;f *= 1 - (measured?.27:.42)*back;g*=1-(measured?.06:.10)*back;
    let occ=this.occ||0;
    // Sound through a solid wall is softer and darker, but is not silenced.
    // Doorway cues opt out; fixed-to-head controls and voices are unaffected.
    if(heard){occ=0;g*=heard.g;f=Math.min(f,heard.cut);}
    else if(PB.map&&!this.fix&&!this.skipMap){if(snap||!this.mapAt||now()>this.mapAt){this.mapAt=now()+.18;this.wallOcc=PB.map.sight(me,this)?0:.72;}occ=Math.max(occ,this.wallOcc||0,this.mapOcc||0);}
    // More than life here too: a wall takes nearly all the treble, so round a corner
    // is unmistakable. Words and warnings keep enough to be understood.
    if(occ){const plain=this.voiceLane==='script'||this.voiceLane==='hint'||this.priority==='critical';
      f=Math.min(f,20000*Math.pow(plain?.02:.0045,occ));g*=1-(plain?.55:.62)*occ;}
    // Listen is a directional search tool, not a hidden volume control for
    // an already addressed instruction. Preserve a speaking character's true
    // location, occlusion, distance and room; exempt only script/hint from
    // the extra artificial spotlight. Physical testimony still requires aim.
    const addressed = this.voiceLane==='script'||this.voiceLane==='hint';
    if (this.mode === 'poi' && !this.ownFoot && !this.footResidue && (this.secret || (!addressed&&this.voiceRole!=='ear'))) {
      const beam = Math.exp(-Math.pow(p.a / .32, 2)); this.beam = beam;
      const z = PB.zoom; g *= (1 - z) + z * (.12 + 3.2 * beam); if (this.secret) g *= z * beam;
    }
    // Which way a person is facing: a heading, or something that has one. Turned away, a voice is quieter and duller,
    // while the room keeps all of it. Measured talkers (pb3d/world.js), and as clear as words the player needs allow.
    if(this.facing!=null&&!this.fix){
      const h=typeof this.facing==='object'?this.facing.facing:this.facing;
      if(Number.isFinite(h)){const dx=PB.me.x-this.x,dz=PB.me.z-this.z,l=Math.hypot(dx,dz)||1,q=Math.acos(clamp((dx*Math.sin(h)-dz*Math.cos(h))/l,-1,1))/Math.PI*4,i=Math.min(3,Math.floor(q)),at=a=>a[i]+(a[i+1]-a[i])*(q-i);
        const need=this.voiceLane==='script'||this.voiceLane==='hint'?(life?1:.5):1;
        g*=Math.pow(10,-at([0,.8,1.6,6.8,6.8])*need/20);f=Math.min(f,20000*Math.pow(2,-at([0,1.8,5.8,12.8,17])*need/5));}
    }
    if(this.voiceLane==='ambient')duck*=1-.83*PB.give;
    if (this.loop && !(this.mode==='poi'&&CRITICAL.has(this.n)) && this.priority!=='critical') duck *= 1 - .74 * PB.give;
    else if(!this.loop&&/^(boot|warden_keys|coat_)/.test(this.n))duck*=1-.72*PB.give;   // a guard's boots stay clear, but under the words
    else if(!this.loop&&/^(st_|boom$)/.test(this.n))duck*=1-.4*PB.give;   // so do your own, by less
    else if(this.loop&&!this.voiceRole&&!S_quiet())duck*=1-.45*PB.give;   // even what you are looking for makes room for words                           // ambience steps back while someone speaks
    this.duck=duck;g*=duck;
    // very close sounds sit just off the head, never inside it
    const m = Math.max(d, .35), k = m < 1 && !this.pan.pb3d ? 1 / m : 1, t = device.currentTime, tc = snap ? 0 : .025;
    this.params ||= new Map();
    const set = (ap, v) => {
      const old=this.params.get(ap);
      if(!snap&&old!==undefined&&Math.abs(old-v)<=Math.max(.0005,Math.abs(v)*.0015))return;
      this.params.set(ap,v);
      if(snap)ap.value=v;else ap.setTargetAtTime(v,t,tc);
    };
    const X = p.r * k, Y = y * k, Z = -p.f * k;
    if (this.pan.positionX) { set(this.pan.positionX, X); set(this.pan.positionY, Y); set(this.pan.positionZ, Z || -.001); }
    else if(snap||!this.lastPos||Math.hypot(X-this.lastPos[0],Y-this.lastPos[1],Z-this.lastPos[2])>.003){
      // Measured FIR crossfade may briefly defer. Commit the coordinate
      // cache only when accepted, so a turn which stops is retried in place.
      if(this.pan.setPosition(X,Y,Z||-.001)!==false)this.lastPos=[X,Y,Z];
    }
    if(this.radio)f=Math.min(f,5200);
    else if(this.voiceRole==='ear')f=Math.min(f,6800);
    else if(this.voiceRole==='tan')f=Math.min(f,4800);
    else if(this.voiceRole==='tape')f=Math.min(f,6300);
    set(this.vol.gain, g); set(this.lp.frequency, clamp(f, 180, 20000));
    // Dry world already uses the adjustable environment bus. The wet return
    // is shared, so only its world-channel inputs receive the same intended
    // attenuation. Speech and navigational/gameplay cue depth survives
    // turning environment volume down; zoom leaves a small natural tail.
    if(PB.acoustics?.send(this,device))return;
    const directVoice=this.voiceLane==='script'||this.voiceLane==='hint'||this.voiceLane==='direct';
    set(this.send.gain,this.space(d)*(directVoice&&this.voiceRole!=='tan'?1-.42*levels.clarity:1));
  }
  stop(f = .08) {
    if (!this.s || this.dead || this.stopping) return;
    this.stopping=true;const t=ctx.currentTime,duration=Math.max(.005,f);
    try{this.vol.gain.cancelScheduledValues(t);this.vol.gain.setTargetAtTime(0,t,duration/3);
      if(this.routeFrom){this.disposeAt=now()+duration*1.6+.02;}
      else this.s.stop(t+duration*1.6+.02);
    }catch(e){if(this.routeFrom)this.dispose();}
    for(const tap of [...(this.routeTaps||[])])tap.stop(duration);
    PB.acoustics?.quiet(this,duration);
    this.g=0;if(this.voiceRole)PB.onVoiceStop?.(this);
  }
  // Immediate cut is reserved for interrupted title audio. Shared doorway
  // taps must never stop their physical source unless the source itself is cut.
  cut() {
    if(!this.s||this.dead)return;this.stopping=true;this.g=0;const t=ctx.currentTime;
    try{this.vol.gain.cancelScheduledValues(t);this.vol.gain.setValueAtTime(0,t);}catch(e){}
    if(this.routeFrom){this.dispose();return;}
    for(const tap of [...(this.routeTaps||[])])tap.cut();
    PB.acoustics?.quiet(this,.003);
    try{this.s.stop(t);}catch(e){}
  }
  fade(g, s = .5) { this.g = g; if (!this.pan && this.vol) this.vol.gain.setTargetAtTime(g*(this.placeGain??1), ctx.currentTime, s / 3); }
  speed(r, s = .1) {
    if(this.routeFrom||!this.s)return;
    const t=now(),cursor=this.cursor(t);
    this.position=cursor.position;this.positionAt=Math.max(t,this.positionAt);
    this.rateFrom=cursor.rate;this.rateDecay=s;this.targetRate=r;
    if(this.heldRate===undefined)this.s.playbackRate.setTargetAtTime(r,ctx.currentTime,s);
  }
}
// A running AudioContext can lose its route without losing its clock.
// Only a player request may replace it. Build everything with the old
// graph intact. Keep the exact Src objects used by the scene's closures.
function copySound(source,graph,replacements){
  const origin=source.routeFrom&&replacements.get(source.routeFrom);
  if(source.dead||source.stopping||source.routeFrom&&!origin)return;
  const t=now(),cursor=origin?null:source.cursor(t);
  if(cursor&&!source.loop&&cursor.position>=source.s.buffer.duration)return;
  const clone=Object.assign(Object.create(Src.prototype),source);
  // No live graph objects from the old context may be reused, except
  // immutable decoded samples. In particular, portal taps share one input.
  for(const key of ['s','voiceHP','lp','vol','pan','send','input','params','lastPos','heldRate','pendingStart'])delete clone[key];
  if(cursor){
    clone.position=cursor.position;clone.positionAt=Math.max(t,source.positionAt);
    clone.rateFrom=cursor.rate;clone.pendingStart=true;
  }
  clone.connectAudio(graph,source.s.buffer,origin);
  if(!clone.pan)clone.vol.gain.value=source.vol.gain.value;
  replacements.set(source,clone);
}
function commitSources(replacements){
  for(const s of [...srcs]){
    const other=replacements.get(s);
    if(!other){s.dispose();continue;}
    if(!s.routeFrom){
      s.s.onended=null;
      for(const node of [s.s,s.voiceHP])try{node?.disconnect();}catch{}
    }
    for(const node of [s.lp,s.vol,s.pan,s.send])try{node?.disconnect();}catch{}
    delete s.heldRate;delete s.lastPos;delete s.params;delete s.pendingStart;
    Object.assign(s,other);
    if(!s.routeFrom){
      const audio=s.s;
      audio.onended=()=>{if(s.s===audio)s.dispose();};
    }
  }
}
function closeDevice(device){
  if(!device||device.state==='closed')return;
  try{device.close().catch(()=>{});}catch{}
}
async function reconnectAudio(current){
  if(!ctx||!frozen||!current())throw new Stop();
  const held=frozen,previous=mixer,revision=run;
  const valid=()=>current()&&held===frozen&&revision===run&&previous===mixer;
  const next=new AC({latencyHint:'interactive'});
  try{
    window.webkit?.messageHandlers?.playing?.postMessage(1);
    await wakeClock(next,3500);
    if(!valid())throw new Stop();
    if(PBHRTF.selected==='native')await prepareNative(next);
    else if(PBHRTF.selected==='pb3d'){
      try{await PBHRTF.prepareDevice(next);}
      catch{
        if(!valid())throw new Stop();
        PBHRTF.markUnavailable(next);
        await prepareNative(next);
      }
    }
    else await PBHRTF.load(PBHRTF.selected,next.sampleRate);
    if(!valid())throw new Stop();
    const graph=makeMixer(next,true);
    for(const name of ['music','musicSpeech','world','worldG','ambientRoomGain']){
      graph[name].gain.value=previous[name].gain.value;
    }
    for(const name of ['musLP','worldLP','ambientRoomLP']){
      graph[name].frequency.value=previous[name].frequency.value;
    }
    let space=null,returnGain=null;
    if(roomSpec&&!PB.acoustics?.active){
      space=next.createConvolver();space.buffer=impulse(next,...roomSpec);
      returnGain=next.createGain();returnGain.gain.value=roomSpec[1];
      graph.roomIn.connect(space);space.connect(returnGain);returnGain.connect(graph.master);
    }
    const replacements=new Map();
    for(const source of srcs)if(!source.routeFrom)copySound(source,graph,replacements);
    for(const source of srcs)if(source.routeFrom)copySound(source,graph,replacements);
    if(!valid())throw new Stop();
    commitSources(replacements);
    useMixer(graph);
    PBHRTF.deviceChanged?.(next);
    PB.acoustics?.rebuild();
    room=space;roomG=returnGain;retiringRoom=null;spatialReady=null;
    clockSeen=-1;clockStill=0;
    closeDevice(previous.ctx);
    return next;
  }catch(error){
    if(next!==ctx)closeDevice(next);
    throw error;
  }
}
const play = (n, o) => new Src(n, o);
function silence(f = .3) { for (const s of [...srcs]) s.stop(f); }
// Equal target and time-constant on an unchanged exponential do not alter
// its trajectory. Do not enqueue identical Web Audio events every display
// frame for an hour. Speech preparation writes through the same cache.
const busTargets=new WeakMap();
function busTarget(param,value,tc){
  const row=busTargets.get(param);
  if(row&&row.value===value&&row.tc===tc)return;
  param.setTargetAtTime(value,ctx.currentTime,tc);
  if(row){row.value=value;row.tc=tc;}else busTargets.set(param,{value,tc});
}
function prepareSpeech(seconds=.12){if(!ctx)return;PB.focus=Math.max(PB.focus,.75);PB.focusEnd=Math.max(PB.focusEnd,now()+seconds);const low=1-(.56+.17*levels.clarity)*giving();busTarget(worldG.gain,low,.034);busTarget(ambientRoomGain.gain,levels.ambience*low*world.gain.value,.034);busTarget(musicSpeech.gain,.53-.22*levels.clarity,.034);}

// ---- time: scenes wait on the audio clock, so pausing the sound pauses the story
function wait(s) {
  const r = run;
  return new Promise((ok, no) => { waits.add({ t: now() + s, ok: () => run === r ? ok() : no(new Stop()), r }); });
}
function until(fn, max = 1e9) {
  const r = run;
  return new Promise((ok, no) => { waits.add({ fn, t: now() + max, ok: v => run === r ? ok(v) : no(new Stop()), r }); });
}
let last = 0, lastSpatial = -1, mem = 0; const ticks = new Set();
function frame() {
  requestAnimationFrame(frame); watchClock();
  if (!ctx || isFrozen() || ctx.state !== 'running') return;
  const t = now(), dt = Math.min(.1, t - last); if (dt <= 0) return; last = t;
  for (const f of [...ticks]) f(dt, t);
  const z = PB.zoomOn ? 1 : 0; PB.zoom += clamp(z - PB.zoom, -dt * 4, dt * 4);
  PB.focus += clamp((t < PB.focusEnd ? 1 : 0) - PB.focus, -dt * 2.2, dt * 6);
  PB.give = PB.focus*giving();
  // PB.memory: Mother is speaking, so the place you are really in goes dull and far off
  mem+=clamp((PB.memory?1:0)-mem,-dt*1.1,dt*1.8);
  const worldTone=20000*Math.pow(420/20000,Math.max(PB.zoom,mem*.95)),worldFocus=(1-.6*mem)*(1-.45*PB.zoom)*(1-(.55+.19*levels.clarity)*PB.give)*(1-.09*levels.clarity);
  busTarget(worldLP.frequency,worldTone,.03);
  busTarget(worldG.gain,worldFocus,.03);
  // One shared wet convolver, but a separate world send filter/fader before
  // it ensures ambience and zoom never erase close, positional cue depth.
  busTarget(ambientRoomLP.frequency,worldTone,.03);
  busTarget(ambientRoomGain.gain,levels.ambience*worldFocus*world.gain.value,.04);
  // Independent speech gain preserves the player fader and chapter score automation.
  busTarget(musicSpeech.gain,1-(.47+.24*levels.clarity)*PB.focus,PB.focus>0.25?.045:.12);
  // AudioParams smooth between updates. Keep game/input ticks at display rate;
  // 30Hz spatial updates avoid redundant HRTF convolution churn on A15.
  if(t-lastSpatial>=.029){lastSpatial=t;PB.acoustics?.frame({ambience:levels.ambience,focus:worldFocus*world.gain.value,clarity:levels.clarity});for(const s of srcs)s.place();}
  for (const w of [...waits]) {
    if (w.r !== run) { waits.delete(w); w.ok(); continue; }
    const hit = w.fn ? w.fn() : false;
    if (hit || t >= w.t) { waits.delete(w); w.ok(hit); }
  }
}
requestAnimationFrame(frame);
function cancel(immediate=false) { run++; pinned=new Set();pruneRaw(); variationState.clear(); for (const w of [...waits]) { waits.delete(w); w.ok(); } ticks.clear(); PB.memory=false; if(immediate){for(const s of [...srcs])s.cut();}else silence(.1); PB.zoomOn = false; PB.focusEnd = 0; PB.focus = 0; PB.map=null; PB.acoustics?.leave(); }

Object.assign(PB, { giving, start, resumeAudio, reconnectAudio, freezeGame, thawGame, isFrozen, prepareSpeech, busy: () => waits.size > 0, setRoom, setLevels, need, fetchAll, play, silence, wait, until, cancel, Stop, me, rel, clamp, rnd, pick, ticks, srcs, now,
  mixSnapshot:()=>({voiceFocus:PB.focus,scoreVoiceGain:musicSpeech?.gain?.value??1,scoreSceneGain:music?.gain?.value??.5,playerMusic:levels.music,worldSpeechGain:worldG?.gain?.value??1,ambientWetGain:ambientRoomGain?.gain?.value??1,clarity:levels.clarity,renderTrimDb:-2.5}),
  // Diagnostic hash of actual sampled impulse data, computed only on explicit QA request.
  roomFingerprint:()=>{if(!room?.buffer)return null;let h=2166136261;for(let i=0;i<room.buffer.numberOfChannels;i++){const a=room.buffer.getChannelData(i);for(let j=0;j<a.length;j+=127)h=Math.imul(h^Math.round(a[j]*1000000),16777619)>>>0;}return {length:room.buffer.length,hash:h};},
  tone: (f, s = .4) => musLP.frequency.setTargetAtTime(f, ctx.currentTime, s / 3),              // closes or opens the music
  duck: (g, s = .4) => { world.gain.setTargetAtTime(g, ctx.currentTime, s / 3); }, musicVol: (g, s = .5) => music.gain.setTargetAtTime(g, ctx.currentTime, s / 3) });
}
